import { Injectable, OnModuleInit } from '@nestjs/common';
import { getSupabaseClient } from '../../storage/database/supabase-client';

export type GameMode = 'beans' | 'points';
export type RoomType = 'single' | 'multi'; // 单人对战 / 多人对战

@Injectable()
export class RoomService implements OnModuleInit {
  onModuleInit() {
    // 启动定时清理任务（每分钟执行一次）
    setInterval(() => {
      this.cleanExpiredRooms();
    }, 60 * 1000);
    
    // 启动时也执行一次清理
    this.cleanExpiredRooms();
  }

  // 清理过期房间（超过10分钟未开始）
  async cleanExpiredRooms() {
    console.log('[定时任务] 检查过期房间...');
    const client = getSupabaseClient();
    
    // 计算10分钟前的时间
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    
    try {
      // 查找过期房间：状态为waiting且创建时间超过10分钟
      const { data: expiredRooms, error: findError } = await client
        .from('rooms')
        .select('id, room_number')
        .eq('status', 'waiting')
        .lt('created_at', tenMinutesAgo);

      if (findError) {
        console.error('查找过期房间失败:', findError);
        return;
      }

      if (!expiredRooms || expiredRooms.length === 0) {
        return;
      }

      console.log(`发现 ${expiredRooms.length} 个过期房间，正在清理...`);

      // 删除过期房间的玩家记录
      for (const room of expiredRooms) {
        await client
          .from('room_players')
          .delete()
          .eq('room_id', room.id);
      }

      // 删除过期房间
      const roomIds = expiredRooms.map(r => r.id);
      const { error: deleteError } = await client
        .from('rooms')
        .delete()
        .in('id', roomIds);

      if (deleteError) {
        console.error('删除过期房间失败:', deleteError);
      } else {
        console.log(`已清理 ${expiredRooms.length} 个过期房间:`, expiredRooms.map(r => r.room_number).join(', '));
      }
    } catch (error) {
      console.error('清理过期房间异常:', error);
    }
  }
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

  async createRoom(creatorId: number, baseStake: number, gameMode: GameMode = 'beans', roomType: RoomType = 'single') {
    const client = getSupabaseClient();
    
    // 欢乐豆模式需要检查余额
    if (gameMode === 'beans') {
      const { data: user, error: userError } = await client
        .from('users')
        .select('beans')
        .eq('id', creatorId)
        .single();

      if (userError || !user) {
        throw new Error('用户不存在');
      }

      if (user.beans < baseStake) {
        throw new Error('欢乐豆不足');
      }
    }
    // 积分模式不需要检查余额，每局从0开始
    
    // 生成房间号
    const roomNumber = Math.floor(100000 + Math.random() * 900000).toString();
    
    const { data, error } = await client
      .from('rooms')
      .insert({
        room_number: roomNumber,
        creator_id: creatorId,
        status: 'waiting',
        base_beans: gameMode === 'beans' ? baseStake : 0,
        base_points: gameMode === 'points' ? baseStake : 0, // 这里的baseStake表示每赢一局获得的积分
        game_mode: gameMode,
        room_type: roomType, // 房间类型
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

    // 欢乐豆模式需要检查余额
    if (room.game_mode === 'beans') {
      const { data: user } = await client
        .from('users')
        .select('beans')
        .eq('id', userId)
        .single();

      if (user && user.beans < room.base_beans) {
        throw new Error('欢乐豆不足，无法加入');
      }
    }
    // 积分模式不需要检查余额，每局从0开始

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

    if (room.game_mode === 'points') {
      // 积分模式：赢家获得积分，输家不扣分
      const winPoints = room.base_points || 10; // 每赢一局获得的积分
      
      // 获取赢家当前积分
      const { data: winner } = await client
        .from('users')
        .select('points')
        .eq('id', winnerId)
        .single();

      if (!winner) {
        throw new Error('赢家不存在');
      }

      const newPoints = (winner.points || 0) + winPoints;
      
      // 更新赢家积分
      await client
        .from('users')
        .update({ points: newPoints })
        .eq('id', winnerId);

      // 记录积分变动
      await client
        .from('point_records')
        .insert({
          user_id: winnerId,
          room_id: roomId,
          change_amount: winPoints,
          balance_after: newPoints,
          reason: `游戏获胜 - 房间${room.room_number}`
        });

      // 更新房间状态为已完成
      await client
        .from('rooms')
        .update({ status: 'finished' })
        .eq('id', roomId);

      return {
        winnerId,
        winAmount: winPoints,
        gameMode: room.game_mode,
        message: `恭喜！获得 ${winPoints} 积分`
      };
    } else {
      // 欢乐豆模式：赢家赢得所有底注
      const { data: players } = await client
        .from('room_players')
        .select('user_id')
        .eq('room_id', roomId);

      if (!players || players.length === 0) {
        throw new Error('房间内没有玩家');
      }

      const stakeAmount = room.base_beans;
      const totalPot = stakeAmount * players.length;
      const winnerWin = totalPot - stakeAmount; // 赢家净赢得的金额

      // 更新赢家余额
      const { data: winner } = await client
        .from('users')
        .select('beans')
        .eq('id', winnerId)
        .single();

      if (!winner) {
        throw new Error('赢家不存在');
      }

      const newWinnerBalance = winner.beans + winnerWin;
      
      await client
        .from('users')
        .update({ beans: newWinnerBalance })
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

      // 更新输家余额
      for (const player of players) {
        if (player.user_id !== winnerId) {
          const { data: loser } = await client
            .from('users')
            .select('beans')
            .eq('id', player.user_id)
            .single();

          if (loser) {
            await client
              .from('point_records')
              .insert({
                user_id: player.user_id,
                room_id: roomId,
                change_amount: -stakeAmount,
                balance_after: loser.beans,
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
        gameMode: room.game_mode,
        message: `恭喜！获得 ${winnerWin} 欢乐豆`
      };
    }
  }
}
