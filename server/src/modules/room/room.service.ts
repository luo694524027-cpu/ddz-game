import { Injectable } from '@nestjs/common';
import { getSupabaseClient } from '../../storage/database/supabase-client';

export type GameMode = 'beans' | 'points';

@Injectable()
export class RoomService {
  async getRooms(gameMode?: GameMode) {
    const client = getSupabaseClient();
    
    let query = client
      .from('rooms')
      .select('*')
      .order('created_at', { ascending: false });

    if (gameMode) {
      query = query.eq('game_mode', gameMode);
    }

    const { data, error } = await query;

    if (error) {
      throw new Error(`获取房间列表失败: ${error.message}`);
    }

    return data;
  }

  async createRoom(creatorId: number, baseStake: number, gameMode: GameMode = 'beans') {
    const client = getSupabaseClient();
    
    // 检查用户是否有足够的积分/欢乐豆
    const { data: user, error: userError } = await client
      .from('users')
      .select('beans, points')
      .eq('id', creatorId)
      .single();

    if (userError || !user) {
      throw new Error('用户不存在');
    }

    const currentBalance = gameMode === 'beans' ? user.beans : user.points;
    if (currentBalance < baseStake) {
      throw new Error(`${gameMode === 'beans' ? '欢乐豆' : '积分'}不足`);
    }
    
    // 生成房间号
    const roomNumber = Math.floor(100000 + Math.random() * 900000).toString();
    
    const { data, error } = await client
      .from('rooms')
      .insert({
        room_number: roomNumber,
        creator_id: creatorId,
        status: 'waiting',
        base_beans: gameMode === 'beans' ? baseStake : 0,
        base_points: gameMode === 'points' ? baseStake : 0,
        game_mode: gameMode,
        max_players: 3,
        current_players: 1
      })
      .select()
      .single();

    if (error) {
      throw new Error(`创建房间失败: ${error.message}`);
    }

    // 将创建者加入房间玩家表
    await client
      .from('room_players')
      .insert({
        room_id: data.id,
        user_id: creatorId,
        position: 0,
        is_ready: false
      });

    return data;
  }

  async joinRoom(roomId: number, userId: number) {
    const client = getSupabaseClient();
    
    // 检查房间状态
    const { data: room, error: roomError } = await client
      .from('rooms')
      .select('*')
      .eq('id', roomId)
      .single();

    if (roomError || !room) {
      throw new Error('房间不存在');
    }

    if (room.status !== 'waiting') {
      throw new Error('游戏已开始，无法加入');
    }

    if (room.current_players >= room.max_players) {
      throw new Error('房间已满');
    }

    // 检查用户是否有足够的积分/欢乐豆
    const { data: user } = await client
      .from('users')
      .select('beans, points')
      .eq('id', userId)
      .single();

    const requiredAmount = room.game_mode === 'beans' ? room.base_beans : room.base_points;
    const currentBalance = room.game_mode === 'beans' ? user?.beans : user?.points;

    if (currentBalance < requiredAmount) {
      throw new Error(`${room.game_mode === 'beans' ? '欢乐豆' : '积分'}不足，无法加入`);
    }

    // 检查用户是否已在房间中
    const { data: existingPlayer } = await client
      .from('room_players')
      .select('*')
      .eq('room_id', roomId)
      .eq('user_id', userId)
      .maybeSingle();

    if (existingPlayer) {
      throw new Error('已在房间中');
    }

    // 加入房间
    const position = room.current_players;
    await client
      .from('room_players')
      .insert({
        room_id: roomId,
        user_id: userId,
        position,
        is_ready: false
      });

    // 更新房间人数
    await client
      .from('rooms')
      .update({ current_players: room.current_players + 1 })
      .eq('id', roomId);

    return { roomId, position, gameMode: room.game_mode };
  }

  async leaveRoom(roomId: number, userId: number) {
    const client = getSupabaseClient();
    
    // 删除玩家记录
    const { error } = await client
      .from('room_players')
      .delete()
      .eq('room_id', roomId)
      .eq('user_id', userId);

    if (error) {
      throw new Error(`离开房间失败: ${error.message}`);
    }

    // 更新房间人数
    const { data: room } = await client
      .from('rooms')
      .select('current_players')
      .eq('id', roomId)
      .single();

    if (room) {
      const newCount = Math.max(0, room.current_players - 1);
      await client
        .from('rooms')
        .update({ current_players: newCount })
        .eq('id', roomId);

      // 如果房间为空，删除房间
      if (newCount === 0) {
        await client.from('rooms').delete().eq('id', roomId);
      }
    }
  }

  // 游戏结算 - 更新积分/欢乐豆
  async settleGame(roomId: number, winnerId: number) {
    const client = getSupabaseClient();
    
    // 获取房间信息
    const { data: room, error: roomError } = await client
      .from('rooms')
      .select('*')
      .eq('id', roomId)
      .single();

    if (roomError || !room) {
      throw new Error('房间不存在');
    }

    // 获取房间内所有玩家
    const { data: players } = await client
      .from('room_players')
      .select('user_id')
      .eq('room_id', roomId);

    if (!players || players.length === 0) {
      throw new Error('房间内没有玩家');
    }

    const stakeAmount = room.game_mode === 'beans' ? room.base_beans : room.base_points;
    const totalPot = stakeAmount * players.length;
    const loserCount = players.length - 1;
    const winnerWin = totalPot - stakeAmount; // 赢家净赢得的金额

    // 更新赢家余额
    const balanceField = room.game_mode === 'beans' ? 'beans' : 'points';
    const { data: winner } = await client
      .from('users')
      .select(balanceField)
      .eq('id', winnerId)
      .single();

    if (!winner) {
      throw new Error('赢家不存在');
    }

    const newWinnerBalance = winner[balanceField] + winnerWin;
    
    await client
      .from('users')
      .update({ [balanceField]: newWinnerBalance })
      .eq('id', winnerId);

    // 记录积分变动
    await client
      .from('point_records')
      .insert({
        user_id: winnerId,
        room_id: roomId,
        change_amount: winnerWin,
        balance_after: newWinnerBalance,
        reason: `游戏获胜 - 房间${room.room_number}`
      });

    // 更新输家余额（扣除的金额已经在加入房间时处理，这里只记录）
    for (const player of players) {
      if (player.user_id !== winnerId) {
        const { data: loser } = await client
          .from('users')
          .select(balanceField)
          .eq('id', player.user_id)
          .single();

        if (loser) {
          await client
            .from('point_records')
            .insert({
              user_id: player.user_id,
              room_id: roomId,
              change_amount: -stakeAmount,
              balance_after: loser[balanceField],
              reason: `游戏失败 - 房间${room.room_number}`
            });
        }
      }
    }

    // 更新房间状态为已完成
    await client
      .from('rooms')
      .update({ status: 'finished' })
      .eq('id', roomId);

    return {
      winnerId,
      winAmount: winnerWin,
      gameMode: room.game_mode
    };
  }
}
