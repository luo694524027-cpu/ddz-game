import { Injectable } from '@nestjs/common';
import { getSupabaseClient } from '../../storage/database/supabase-client';

@Injectable()
export class RoomService {
  async getRooms() {
    const client = getSupabaseClient();
    
    const { data, error } = await client
      .from('rooms')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`获取房间列表失败: ${error.message}`);
    }

    return data;
  }

  async createRoom(creatorId: number, baseBeans: number) {
    const client = getSupabaseClient();
    
    // 生成房间号
    const roomNumber = Math.floor(100000 + Math.random() * 900000).toString();
    
    const { data, error } = await client
      .from('rooms')
      .insert({
        room_number: roomNumber,
        creator_id: creatorId,
        status: 'waiting',
        base_beans: baseBeans,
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

    return { roomId, position };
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
}
