import { Controller, Get, Post, Body, Param, Query, HttpException, HttpStatus } from '@nestjs/common';
import { RoomService, GameMode, RoomType } from './room.service';

@Controller('rooms')
export class RoomController {
  constructor(private readonly roomService: RoomService) {}

  @Get()
  async getRooms(@Query('gameMode') gameMode?: GameMode) {
    try {
      const rooms = await this.roomService.getRooms(gameMode);
      return {
        code: 200,
        message: '获取房间列表成功',
        data: rooms
      };
    } catch (error) {
      console.error('获取房间列表失败:', error);
      throw new HttpException(
        error.message || '获取房间列表失败',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Post()
  async createRoom(@Body() body: { creatorId: number; baseStake?: number; gameMode?: GameMode; roomType?: RoomType }) {
    try {
      const room = await this.roomService.createRoom(
        body.creatorId, 
        body.baseStake || 100,
        body.gameMode || 'beans',
        body.roomType || 'single'
      );
      return {
        code: 200,
        message: '创建房间成功',
        data: room
      };
    } catch (error) {
      console.error('创建房间失败:', error);
      throw new HttpException(
        error.message || '创建房间失败',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Post(':id/join')
  async joinRoom(@Param('id') roomId: string, @Body() body: { userId: number }) {
    try {
      const result = await this.roomService.joinRoom(parseInt(roomId), body.userId);
      return {
        code: 200,
        message: '加入房间成功',
        data: result
      };
    } catch (error) {
      console.error('加入房间失败:', error);
      throw new HttpException(
        error.message || '加入房间失败',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Post(':id/leave')
  async leaveRoom(@Param('id') roomId: string, @Body() body: { userId: number }) {
    try {
      await this.roomService.leaveRoom(parseInt(roomId), body.userId);
      return {
        code: 200,
        message: '离开房间成功'
      };
    } catch (error) {
      console.error('离开房间失败:', error);
      throw new HttpException(
        error.message || '离开房间失败',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Post(':id/settle')
  async settleGame(@Param('id') roomId: string, @Body() body: { winnerId: number }) {
    try {
      const result = await this.roomService.settleGame(parseInt(roomId), body.winnerId);
      return {
        code: 200,
        message: '游戏结算成功',
        data: result
      };
    } catch (error) {
      console.error('游戏结算失败:', error);
      throw new HttpException(
        error.message || '游戏结算失败',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }
}
