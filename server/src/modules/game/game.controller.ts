import { Controller, Post, Get, Body, Param, Query } from '@nestjs/common';
import { GameService, GameState, PlayerState, Card } from './game.service';
import { getSupabaseClient } from '../../storage/database/supabase-client';

// 内存中存储游戏状态
const gameStates = new Map<number, GameState>();

// AI玩家配置
const AI_PLAYERS = [
  { id: 9991, nickname: 'AI小明', avatar: '' },
  { id: 9992, nickname: 'AI小红', avatar: '' },
];

@Controller('game')
export class GameController {
  constructor(private readonly gameService: GameService) {}

  // 开始游戏（发牌）
  @Post('start/:roomId')
  async startGame(@Param('roomId') roomId: string) {
    const client = getSupabaseClient();
    const roomIdNum = parseInt(roomId);
    
    // 获取房间信息
    const { data: room, error } = await client
      .from('rooms')
      .select('*')
      .eq('id', roomIdNum)
      .single();

    if (error || !room) {
      throw new Error('房间不存在');
    }

    // 获取房间玩家
    const { data: roomPlayers } = await client
      .from('room_players')
      .select('user_id, position, is_ready')
      .eq('room_id', roomIdNum);

    if (!roomPlayers || roomPlayers.length < 1) {
      throw new Error('房间内玩家不足');
    }

    // 创建牌堆并发牌
    const deck = this.gameService.createDeck();
    const { playerCards, bottomCards } = this.gameService.dealCards(deck);

    // 构建玩家状态
    const players: PlayerState[] = [];
    
    // 添加真实玩家
    for (let i = 0; i < roomPlayers.length; i++) {
      const { data: user } = await client
        .from('users')
        .select('id, nickname')
        .eq('id', roomPlayers[i].user_id)
        .single();

      if (user) {
        players.push({
          id: user.id,
          nickname: user.nickname,
          isAI: false,
          cards: playerCards[i] || [],
          isLandlord: false,
          isReady: true
        });
      }
    }

    // 添加AI玩家（单人模式）
    const isSingleMode = roomPlayers.length === 1;
    if (isSingleMode) {
      for (let i = 0; i < 2; i++) {
        players.push({
          id: AI_PLAYERS[i].id,
          nickname: AI_PLAYERS[i].nickname,
          isAI: true,
          cards: playerCards[i + 1] || [],
          isLandlord: false,
          isReady: true
        });
      }
    }

    // 创建游戏状态
    const gameState: GameState = {
      roomId: roomIdNum,
      status: 'calling',
      deck,
      bottomCards,
      players,
      landlordId: null,
      currentPlayerIndex: 0,
      lastPlay: null,
      winner: null,
      passCount: 0,
      turnStartTime: Date.now(),
      turnTimeout: 30  // 30秒超时
    };

    // 保存到内存
    gameStates.set(roomIdNum, gameState);

    // 更新房间状态
    await client
      .from('rooms')
      .update({ status: 'playing' })
      .eq('id', roomIdNum);

    // 返回游戏状态（隐藏其他玩家手牌）
    return this.getSafeGameState(gameState, players[0].id);
  }

  // 叫地主
  @Post('call/:roomId')
  async callLandlord(
    @Param('roomId') roomId: string,
    @Body() body: { userId: number; call: boolean }
  ) {
    const gameState = gameStates.get(parseInt(roomId));
    if (!gameState) {
      throw new Error('游戏不存在');
    }

    const { userId, call } = body;
    const playerIndex = gameState.players.findIndex(p => p.id === userId);
    
    if (playerIndex === -1) {
      throw new Error('玩家不在游戏中');
    }

    if (call) {
      // 成为地主
      gameState.landlordId = userId;
      gameState.players[playerIndex].isLandlord = true;
      
      // 地主获得底牌
      gameState.players[playerIndex].cards.push(...gameState.bottomCards);
      gameState.players[playerIndex].cards = this.gameService.sortCards(
        gameState.players[playerIndex].cards
      );
      
      gameState.status = 'playing';
      gameState.currentPlayerIndex = playerIndex;
      this.resetTurnTimer(gameState);
    } else {
      // 不叫，轮到下一个玩家
      gameState.currentPlayerIndex = (gameState.currentPlayerIndex + 1) % 3;
      this.resetTurnTimer(gameState);
      
      // 如果转了一圈没人叫，随机指定第一个玩家为地主
      if (gameState.currentPlayerIndex === 0 && gameState.landlordId === null) {
        gameState.landlordId = gameState.players[0].id;
        gameState.players[0].isLandlord = true;
        gameState.players[0].cards.push(...gameState.bottomCards);
        gameState.players[0].cards = this.gameService.sortCards(gameState.players[0].cards);
        gameState.status = 'playing';
        this.resetTurnTimer(gameState);
      }
    }

    return this.getSafeGameState(gameState, userId);
  }

  // AI叫地主
  @Post('ai-call/:roomId')
  async aiCallLandlord(@Param('roomId') roomId: string) {
    const gameState = gameStates.get(parseInt(roomId));
    if (!gameState) {
      throw new Error('游戏不存在');
    }

    // 处理所有AI玩家的叫地主
    const results: { playerId: number; call: boolean }[] = [];
    
    for (const player of gameState.players) {
      if (player.isAI && gameState.landlordId === null) {
        const shouldCall = this.gameService.aiShouldCall(player.cards);
        results.push({ playerId: player.id, call: shouldCall });
        
        if (shouldCall) {
          const playerIndex = gameState.players.findIndex(p => p.id === player.id);
          gameState.landlordId = player.id;
          gameState.players[playerIndex].isLandlord = true;
          gameState.players[playerIndex].cards.push(...gameState.bottomCards);
          gameState.players[playerIndex].cards = this.gameService.sortCards(
            gameState.players[playerIndex].cards
          );
          gameState.status = 'playing';
          gameState.currentPlayerIndex = playerIndex;
          this.resetTurnTimer(gameState);
          break;
        }
      }
    }

    // 如果没有AI叫地主，第一个玩家成为地主
    if (gameState.landlordId === null) {
      gameState.landlordId = gameState.players[0].id;
      gameState.players[0].isLandlord = true;
      gameState.players[0].cards.push(...gameState.bottomCards);
      gameState.players[0].cards = this.gameService.sortCards(gameState.players[0].cards);
      gameState.status = 'playing';
      gameState.currentPlayerIndex = 0;
      this.resetTurnTimer(gameState);
    }

    return {
      results,
      gameState: this.getSafeGameState(gameState, gameState.players.find(p => !p.isAI)?.id || 0)
    };
  }

  // 出牌
  @Post('play/:roomId')
  async playCards(
    @Param('roomId') roomId: string,
    @Body() body: { userId: number; cards: Card[] }
  ) {
    const gameState = gameStates.get(parseInt(roomId));
    if (!gameState) {
      throw new Error('游戏不存在');
    }

    const { userId, cards } = body;
    const playerIndex = gameState.players.findIndex(p => p.id === userId);
    
    if (playerIndex === -1) {
      throw new Error('玩家不在游戏中');
    }

    if (gameState.currentPlayerIndex !== playerIndex) {
      throw new Error('不是你的回合');
    }

    // 验证出牌
    const analysis = this.gameService.analyzeCards(cards);
    if (!analysis) {
      throw new Error('无效的牌型');
    }

    // 检查是否有这些牌
    const playerCards = gameState.players[playerIndex].cards;
    for (const card of cards) {
      const index = playerCards.findIndex(c => 
        c.suit === card.suit && c.rank === card.rank && c.value === card.value
      );
      if (index === -1) {
        throw new Error('你没有这些牌');
      }
    }

    // 检查是否能打过上家
    if (gameState.lastPlay && gameState.lastPlay.playerId !== userId) {
      if (!this.gameService.canPlay(cards, gameState.lastPlay)) {
        throw new Error('打不过上家的牌');
      }
    }

    // 出牌
    for (const card of cards) {
      const index = playerCards.findIndex(c => 
        c.suit === card.suit && c.rank === card.rank && c.value === card.value
      );
      if (index !== -1) {
        playerCards.splice(index, 1);
      }
    }

    // 更新游戏状态
    gameState.lastPlay = {
      cards,
      playerId: userId,
      type: analysis.type
    };
    gameState.passCount = 0;

    // 检查是否获胜
    if (playerCards.length === 0) {
      gameState.winner = userId;
      gameState.status = 'finished';
      return {
        winner: userId,
        gameState: this.getSafeGameState(gameState, userId)
      };
    }

    // 下一个玩家
    gameState.currentPlayerIndex = (gameState.currentPlayerIndex + 1) % 3;
    this.resetTurnTimer(gameState);

    return {
      success: true,
      gameState: this.getSafeGameState(gameState, userId)
    };
  }

  // 过牌
  @Post('pass/:roomId')
  async passPlay(@Param('roomId') roomId: string, @Body() body: { userId: number }) {
    const gameState = gameStates.get(parseInt(roomId));
    if (!gameState) {
      throw new Error('游戏不存在');
    }

    const { userId } = body;
    const playerIndex = gameState.players.findIndex(p => p.id === userId);
    
    if (playerIndex === -1) {
      throw new Error('玩家不在游戏中');
    }

    if (gameState.currentPlayerIndex !== playerIndex) {
      throw new Error('不是你的回合');
    }

    // 不能开头就过
    if (!gameState.lastPlay || gameState.lastPlay.playerId === userId) {
      throw new Error('你必须出牌');
    }

    gameState.passCount++;
    
    // 如果两人都过了，清空上家出牌
    if (gameState.passCount >= 2) {
      gameState.lastPlay = null;
      gameState.passCount = 0;
    }

    // 下一个玩家
    gameState.currentPlayerIndex = (gameState.currentPlayerIndex + 1) % 3;
    this.resetTurnTimer(gameState);

    return {
      success: true,
      gameState: this.getSafeGameState(gameState, userId)
    };
  }

  // AI出牌
  @Post('ai-play/:roomId')
  async aiPlayCards(@Param('roomId') roomId: string) {
    const gameState = gameStates.get(parseInt(roomId));
    if (!gameState) {
      throw new Error('游戏不存在');
    }

    // 获取当前AI玩家
    const currentPlayer = gameState.players[gameState.currentPlayerIndex];
    if (!currentPlayer.isAI) {
      throw new Error('当前不是AI的回合');
    }

    // AI决定出牌
    const lastPlayForAi = gameState.lastPlay && gameState.lastPlay.playerId !== currentPlayer.id
      ? { cards: gameState.lastPlay.cards, type: gameState.lastPlay.type }
      : null;

    const cardsToPlay = this.gameService.aiPlay(currentPlayer.cards, lastPlayForAi);

    if (!cardsToPlay) {
      // AI选择过牌
      gameState.passCount++;
      if (gameState.passCount >= 2) {
        gameState.lastPlay = null;
        gameState.passCount = 0;
      }
      gameState.currentPlayerIndex = (gameState.currentPlayerIndex + 1) % 3;
      this.resetTurnTimer(gameState);
      
      return {
        action: 'pass',
        gameState: this.getSafeGameState(gameState, gameState.players.find(p => !p.isAI)?.id || 0)
      };
    }

    // AI出牌
    for (const card of cardsToPlay) {
      const index = currentPlayer.cards.findIndex(c => 
        c.suit === card.suit && c.rank === card.rank && c.value === card.value
      );
      if (index !== -1) {
        currentPlayer.cards.splice(index, 1);
      }
    }

    const analysis = this.gameService.analyzeCards(cardsToPlay);
    gameState.lastPlay = {
      cards: cardsToPlay,
      playerId: currentPlayer.id,
      type: analysis!.type
    };
    gameState.passCount = 0;

    // 检查AI是否获胜
    if (currentPlayer.cards.length === 0) {
      gameState.winner = currentPlayer.id;
      gameState.status = 'finished';
      return {
        winner: currentPlayer.id,
        action: 'play',
        cards: cardsToPlay,
        gameState: this.getSafeGameState(gameState, gameState.players.find(p => !p.isAI)?.id || 0)
      };
    }

    gameState.currentPlayerIndex = (gameState.currentPlayerIndex + 1) % 3;
    this.resetTurnTimer(gameState);

    return {
      action: 'play',
      cards: cardsToPlay,
      gameState: this.getSafeGameState(gameState, gameState.players.find(p => !p.isAI)?.id || 0)
    };
  }

  // 获取游戏状态
  @Get('state/:roomId')
  async getGameState(@Param('roomId') roomId: string, @Query('userId') userId: string) {
    const gameState = gameStates.get(parseInt(roomId));
    if (!gameState) {
      return { code: 404, message: '游戏不存在', data: null };
    }

    return {
      code: 200,
      data: this.getSafeGameState(gameState, parseInt(userId))
    };
  }

  // 返回安全的游戏状态（隐藏其他玩家手牌）
  private getSafeGameState(gameState: GameState, userId: number) {
    return {
      roomId: gameState.roomId,
      status: gameState.status,
      bottomCards: gameState.status === 'playing' || gameState.status === 'finished' 
        ? gameState.bottomCards 
        : [],
      players: gameState.players.map(p => ({
        id: p.id,
        nickname: p.nickname,
        isAI: p.isAI,
        cardCount: p.cards.length,
        cards: p.id === userId ? p.cards : [],
        isLandlord: p.isLandlord,
        isReady: p.isReady
      })),
      landlordId: gameState.landlordId,
      currentPlayerIndex: gameState.currentPlayerIndex,
      lastPlay: gameState.lastPlay,
      winner: gameState.winner,
      turnStartTime: gameState.turnStartTime,
      turnTimeout: gameState.turnTimeout
    };
  }

  // 重置回合倒计时
  private resetTurnTimer(gameState: GameState) {
    gameState.turnStartTime = Date.now();
  }
}
