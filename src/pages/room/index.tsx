import { View, Text } from '@tarojs/components'
import Taro, { useLoad, useRouter, useDidShow } from '@tarojs/taro'
import type { FC } from 'react'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Network } from '@/network'

// 扑克牌类型
type Card = {
  suit: string
  rank: string
  value: number
  display: string
}

// 玩家状态
type Player = {
  id: number
  nickname: string
  isAI: boolean
  cardCount: number
  cards: Card[]
  isLandlord: boolean
  isReady: boolean
}

// 游戏状态
type GameState = {
  roomId: number
  status: 'waiting' | 'calling' | 'playing' | 'finished'
  bottomCards: Card[]
  players: Player[]
  landlordId: number | null
  currentPlayerIndex: number
  lastPlay: { cards: Card[], playerId: number, type: string } | null
  winner: number | null
  turnStartTime?: number
  turnTimeout?: number
}

// 花色符号
const SUIT_SYMBOLS: Record<string, string> = {
  spade: '♠',
  heart: '♥',
  club: '♣',
  diamond: '♦',
  joker: '🃏'
}

// 花色颜色
const SUIT_COLORS: Record<string, string> = {
  spade: '#1a1a1a',
  heart: '#e53935',
  club: '#1a1a1a',
  diamond: '#e53935',
  joker: '#1a1a1a'
}

const RoomPage: FC = () => {
  const router = useRouter()
  const { roomId, roomType } = router.params
  
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [selectedCards, setSelectedCards] = useState<Card[]>([])
  const [loading, setLoading] = useState(false)
  const [callingPhase, setCallingPhase] = useState(false)
  const [countdown, setCountdown] = useState(30) // 倒计时秒数
  const [isLandscape, setIsLandscape] = useState(true) // 横屏状态（默认横屏）

  useLoad(() => {
    console.log('Room page loaded, roomId:', roomId, 'roomType:', roomType)
    // 检测屏幕方向
    checkScreenOrientation()
  })

  useDidShow(() => {
    if (roomType === 'single') {
      startGame()
    }
  })

  // 检测屏幕方向
  const checkScreenOrientation = () => {
    const info = Taro.getSystemInfoSync()
    const landscape = info.screenWidth > info.screenHeight
    setIsLandscape(landscape)
    console.log('屏幕方向:', landscape ? '横屏' : '竖屏', '宽度:', info.screenWidth, '高度:', info.screenHeight)
  }

  // 监听屏幕旋转
  useEffect(() => {
    const onWindowResize = () => {
      checkScreenOrientation()
    }
    
    // 监听窗口大小变化
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', onWindowResize)
      return () => window.removeEventListener('resize', onWindowResize)
    }
  }, [])

  // 倒计时逻辑
  useEffect(() => {
    if (!gameState || gameState.status !== 'playing') return
    
    // 初始化倒计时
    if (gameState.turnStartTime && gameState.turnTimeout) {
      const elapsed = Math.floor((Date.now() - gameState.turnStartTime) / 1000)
      const remaining = Math.max(0, gameState.turnTimeout - elapsed)
      setCountdown(remaining)
    }
    
    const timer = setInterval(() => {
      if (gameState.turnStartTime && gameState.turnTimeout) {
        const elapsed = Math.floor((Date.now() - gameState.turnStartTime) / 1000)
        const remaining = Math.max(0, gameState.turnTimeout - elapsed)
        setCountdown(remaining)
      }
    }, 1000)
    
    return () => clearInterval(timer)
  }, [gameState?.turnStartTime, gameState?.turnTimeout])

  // 自动过牌逻辑（独立effect）- 暂时禁用
  // useEffect(() => {
  //   if (!gameState || gameState.status !== 'playing' || countdown > 0) return
  //   if (!isMyTurn()) return
  //   
  //   // 倒计时结束，自动过牌
  //   handleAutoPlay()
  // }, [countdown, gameState?.currentPlayerIndex])

  // 自动出牌/过牌 - 暂时禁用
  // const handleAutoPlay = async () => {
  //   if (!gameState || !isMyTurn()) return
  //   
  //   Taro.showToast({ title: '操作超时，自动过牌', icon: 'none' })
  //   await handlePass()
  // }

  // 开始游戏
  const startGame = async () => {
    if (!roomId) {
      console.error('roomId不存在')
      Taro.showToast({ title: '房间ID不存在', icon: 'error' })
      return
    }
    
    setLoading(true)
    try {
      const res = await Network.request({
        url: `/api/game/start/${roomId}`,
        method: 'POST'
      })
      
      console.log('开始游戏响应:', res.data)
      
      if (res.data?.roomId) {
        setGameState(res.data)
        setCallingPhase(res.data.status === 'calling')
        Taro.showToast({ title: '游戏开始', icon: 'success' })
      } else if (res.data?.code === 200 && res.data?.data) {
        setGameState(res.data.data)
        setCallingPhase(res.data.data.status === 'calling')
      } else {
        throw new Error(res.data?.message || '开始游戏失败')
      }
    } catch (error) {
      console.error('开始游戏失败:', error)
      Taro.showToast({ title: '开始游戏失败', icon: 'error' })
    } finally {
      setLoading(false)
    }
  }

  // 获取当前玩家信息
  const getMyPlayer = (): Player | undefined => {
    if (!gameState) return undefined
    const userInfo = Taro.getStorageSync('userInfo')
    return gameState.players.find(p => p.id === userInfo?.id || p.id === 1)
  }

  // 判断是否轮到我
  const isMyTurn = (): boolean => {
    if (!gameState) return false
    const myPlayer = getMyPlayer()
    if (!myPlayer) return false
    return gameState.players[gameState.currentPlayerIndex]?.id === myPlayer.id
  }

  // 叫地主
  const handleCall = async (call: boolean) => {
    if (!gameState) return
    
    const myPlayer = getMyPlayer()
    if (!myPlayer) return
    
    try {
      const res = await Network.request({
        url: `/api/game/call/${roomId}`,
        method: 'POST',
        data: { userId: myPlayer.id, call }
      })
      
      console.log('叫地主响应:', res.data)
      
      if (res.data?.roomId) {
        setGameState(res.data)
        if (call) {
          setCallingPhase(false)
          if (isMyTurn()) {
            Taro.showToast({ title: '你是地主，请出牌', icon: 'none' })
          }
        } else {
          handleAICall()
        }
      } else if (res.data?.code === 200 && res.data?.data) {
        setGameState(res.data.data)
        if (call) {
          setCallingPhase(false)
          if (isMyTurn()) {
            Taro.showToast({ title: '你是地主，请出牌', icon: 'none' })
          }
        } else {
          handleAICall()
        }
      }
    } catch (error) {
      console.error('叫地主失败:', error)
    }
  }

  // AI叫地主
  const handleAICall = async () => {
    try {
      const res = await Network.request({
        url: `/api/game/ai-call/${roomId}`,
        method: 'POST'
      })
      
      console.log('AI叫地主响应:', res.data)
      
      if (res.data?.gameState) {
        setGameState(res.data.gameState)
        setCallingPhase(false)
        if (isMyTurn()) {
          Taro.showToast({ title: '请出牌', icon: 'none' })
        }
      } else if (res.data?.code === 200 && res.data?.data?.gameState) {
        setGameState(res.data.data.gameState)
        setCallingPhase(false)
        if (isMyTurn()) {
          Taro.showToast({ title: '请出牌', icon: 'none' })
        }
      }
    } catch (error) {
      console.error('AI叫地主失败:', error)
    }
  }

  // 选择/取消选择卡牌
  const toggleCardSelection = (card: Card) => {
    const index = selectedCards.findIndex(c => 
      c.suit === card.suit && c.rank === card.rank && c.value === card.value
    )
    
    if (index >= 0) {
      setSelectedCards(selectedCards.filter((_, i) => i !== index))
    } else {
      setSelectedCards([...selectedCards, card])
    }
  }

  // 出牌
  const handlePlay = async () => {
    if (!gameState || selectedCards.length === 0) {
      Taro.showToast({ title: '请选择要出的牌', icon: 'none' })
      return
    }
    
    const myPlayer = getMyPlayer()
    if (!myPlayer) return
    
    try {
      const res = await Network.request({
        url: `/api/game/play/${roomId}`,
        method: 'POST',
        data: { userId: myPlayer.id, cards: selectedCards }
      })
      
      console.log('出牌响应:', res.data)
      
      if (res.data?.gameState) {
        setGameState(res.data.gameState)
        setSelectedCards([])
        if (res.data.winner) {
          handleGameEnd(res.data.winner)
        } else {
          setTimeout(() => handleAIPlay(), 1000)
        }
      } else if (res.data?.success) {
        setGameState(res.data.gameState)
        setSelectedCards([])
        setTimeout(() => handleAIPlay(), 1000)
      } else {
        Taro.showToast({ title: res.data?.message || '出牌失败', icon: 'none' })
      }
    } catch (error) {
      console.error('出牌失败:', error)
      Taro.showToast({ title: '出牌失败', icon: 'error' })
    }
  }

  // 过牌
  const handlePass = async () => {
    if (!gameState) return
    
    const myPlayer = getMyPlayer()
    if (!myPlayer) return
    
    try {
      const res = await Network.request({
        url: `/api/game/pass/${roomId}`,
        method: 'POST',
        data: { userId: myPlayer.id }
      })
      
      console.log('过牌响应:', res.data)
      
      if (res.data?.success || res.data?.gameState) {
        setGameState(res.data.gameState)
        setSelectedCards([])
        setTimeout(() => handleAIPlay(), 1000)
      } else {
        Taro.showToast({ title: res.data?.message || '过牌失败', icon: 'none' })
      }
    } catch (error) {
      console.error('过牌失败:', error)
      Taro.showToast({ title: '过牌失败', icon: 'error' })
    }
  }

  // AI出牌
  const handleAIPlay = async () => {
    if (!gameState) return
    
    const currentPlayer = gameState.players[gameState.currentPlayerIndex]
    if (!currentPlayer?.isAI) return
    
    try {
      const res = await Network.request({
        url: `/api/game/ai-play/${roomId}`,
        method: 'POST'
      })
      
      console.log('AI出牌响应:', res.data)
      
      if (res.data?.gameState) {
        setGameState(res.data.gameState)
        if (res.data.winner) {
          handleGameEnd(res.data.winner)
        } else if (res.data.action === 'play') {
          setTimeout(() => {
            const nextPlayer = gameState.players[(gameState.currentPlayerIndex + 1) % 3]
            if (nextPlayer?.isAI) {
              handleAIPlay()
            }
          }, 1000)
        }
      }
    } catch (error) {
      console.error('AI出牌失败:', error)
    }
  }

  // 游戏结束处理
  const handleGameEnd = async (winnerId: number) => {
    if (!gameState) return
    
    const myPlayer = getMyPlayer()
    const isWin = myPlayer?.id === winnerId
    
    Taro.showModal({
      title: isWin ? '🎉 恭喜获胜！' : '😢 游戏结束',
      content: isWin ? '你赢了这场对局！' : '很遗憾，你输了这场对局',
      showCancel: false,
      confirmText: '返回大厅',
      success: () => {
        Taro.switchTab({ url: '/pages/lobby/index' })
      }
    })
  }

  // 离开房间
  const handleLeaveRoom = () => {
    Taro.showModal({
      title: '提示',
      content: '确定要离开房间吗？',
      success: (res) => {
        if (res.confirm) {
          Taro.switchTab({ url: '/pages/lobby/index' })
        }
      }
    })
  }

  // 渲染单张扑克牌（QQ斗地主风格）
  const renderCard = (card: Card, index: number, isSelected: boolean = false, onClick?: () => void) => {
    const isJoker = card.suit === 'joker'
    const isBigJoker = card.value === 17
    const suitSymbol = SUIT_SYMBOLS[card.suit] || ''
    const suitColor = SUIT_COLORS[card.suit] || '#1a1a1a'
    
    // 计算牌的位移（重叠效果）
    const offsetLeft = index * 28
    
    return (
      <View 
        key={`${card.suit}-${card.rank}-${index}`}
        style={{
          position: 'absolute',
          left: `${offsetLeft}px`,
          transition: 'transform 0.15s ease',
          transform: isSelected ? 'translateY(-20px)' : 'translateY(0)'
        }}
        onClick={onClick}
      >
        <View 
          style={{
            width: '44px',
            height: '64px',
            backgroundColor: '#fff',
            borderRadius: '6px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
            border: isSelected ? '2px solid #fbbf24' : '1px solid #e5e5e5',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '4px 2px',
            boxSizing: 'border-box'
          }}
        >
          {/* 左上角点数和花色 */}
          <View style={{ alignSelf: 'flex-start', display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1 }}>
            <Text style={{ fontSize: '14px', fontWeight: 'bold', color: suitColor }}>
              {card.rank}
            </Text>
            {!isJoker && (
              <Text style={{ fontSize: '12px', color: suitColor, marginTop: '-2px' }}>
                {suitSymbol}
              </Text>
            )}
          </View>
          
          {/* 中央大花色或王 */}
          <View style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {isJoker ? (
              <Text style={{ fontSize: '12px', fontWeight: 'bold', color: isBigJoker ? '#e53935' : '#1a1a1a' }}>
                {isBigJoker ? '大王' : '小王'}
              </Text>
            ) : (
              <Text style={{ fontSize: '22px', color: suitColor }}>
                {suitSymbol}
              </Text>
            )}
          </View>
          
          {/* 右下角点数和花色（倒置） */}
          <View style={{ alignSelf: 'flex-end', display: 'flex', flexDirection: 'column', alignItems: 'center', transform: 'rotate(180deg)', lineHeight: 1 }}>
            <Text style={{ fontSize: '14px', fontWeight: 'bold', color: suitColor }}>
              {card.rank}
            </Text>
            {!isJoker && (
              <Text style={{ fontSize: '12px', color: suitColor, marginTop: '-2px' }}>
                {suitSymbol}
              </Text>
            )}
          </View>
        </View>
      </View>
    )
  }

  // 渲染出的牌（横向展开）
  const renderPlayedCards = (cards: Card[]) => {
    return (
      <View style={{ display: 'flex', flexDirection: 'row', justifyContent: 'center', gap: '4px' }}>
        {cards.map((card, index) => (
          <View key={`played-${card.suit}-${card.rank}-${index}`}>
            <View 
              style={{
                width: '36px',
                height: '52px',
                backgroundColor: '#fff',
                borderRadius: '4px',
                boxShadow: '0 1px 4px rgba(0,0,0,0.1)',
                border: '1px solid #e5e5e5',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Text style={{ 
                fontSize: '12px', 
                fontWeight: 'bold', 
                color: SUIT_COLORS[card.suit] 
              }}
              >
                {card.rank}
              </Text>
              {card.suit !== 'joker' && (
                <Text style={{ fontSize: '14px', color: SUIT_COLORS[card.suit] }}>
                  {SUIT_SYMBOLS[card.suit]}
                </Text>
              )}
              {card.suit === 'joker' && (
                <Text style={{ fontSize: '10px', color: card.value === 17 ? '#e53935' : '#1a1a1a' }}>
                  {card.value === 17 ? '大王' : '小王'}
                </Text>
              )}
            </View>
          </View>
        ))}
      </View>
    )
  }

  // 渲染底牌
  const renderBottomCards = () => {
    if (!gameState || gameState.bottomCards.length === 0) return null
    
    return (
      <View style={{ display: 'flex', justifyContent: 'center', gap: '8px', padding: '8px 0' }}>
        <Text style={{ color: '#fbbf24', fontSize: '12px', marginRight: '8px' }}>底牌:</Text>
        {gameState.bottomCards.map((card, index) => (
          <View key={`bottom-${card.suit}-${card.rank}-${index}`}>
            <View 
              style={{
                width: '32px',
                height: '46px',
                backgroundColor: '#fff',
                borderRadius: '4px',
                boxShadow: '0 1px 4px rgba(0,0,0,0.1)',
                border: '1px solid #e5e5e5',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Text style={{ fontSize: '10px', fontWeight: 'bold', color: SUIT_COLORS[card.suit] }}>
                {card.rank}
              </Text>
              {card.suit !== 'joker' && (
                <Text style={{ fontSize: '12px', color: SUIT_COLORS[card.suit] }}>
                  {SUIT_SYMBOLS[card.suit]}
                </Text>
              )}
            </View>
          </View>
        ))}
      </View>
    )
  }

  // 渲染玩家区域
  const renderPlayerArea = (player: Player) => {
    const isCurrentPlayer = gameState && gameState.players[gameState.currentPlayerIndex]?.id === player.id
    
    return (
      <View style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <View style={{
          width: '56px',
          height: '56px',
          borderRadius: '50%',
          backgroundColor: player.isLandlord ? '#fef3c7' : '#f3f4f6',
          border: player.isLandlord ? '2px solid #f59e0b' : '1px solid #e5e5e5',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative'
        }}
        >
          <Text style={{ fontSize: '24px' }}>{player.isAI ? '🤖' : '👤'}</Text>
          {player.isLandlord && (
            <View style={{
              position: 'absolute',
              top: '-4px',
              right: '-4px',
              backgroundColor: '#f59e0b',
              borderRadius: '10px',
              padding: '1px 4px'
            }}
            >
              <Text style={{ fontSize: '10px', color: '#fff' }}>地主</Text>
            </View>
          )}
        </View>
        <Text style={{ color: '#fff', fontSize: '12px', marginTop: '4px' }}>{player.nickname}</Text>
        <Badge variant={isCurrentPlayer ? 'default' : 'secondary'}>
          {player.cardCount} 张
        </Badge>
      </View>
    )
  }

  // 渲染手牌区域（QQ斗地主风格，重叠排列）
  const renderHandCards = () => {
    const cards = myPlayer?.cards || []
    if (cards.length === 0) return null
    
    // 计算容器宽度：最后一张牌的位置 + 牌宽
    const containerWidth = (cards.length - 1) * 28 + 44
    
    return (
      <View style={{ 
        display: 'flex', 
        justifyContent: 'center',
        padding: '8px 0'
      }}
      >
        <View style={{ 
          position: 'relative', 
          width: `${containerWidth}px`,
          height: '84px'
        }}
        >
          {cards.map((card, index) => {
            const isSelected = selectedCards.some(c => 
              c.suit === card.suit && c.rank === card.rank && c.value === card.value
            )
            return renderCard(card, index, isSelected, () => toggleCardSelection(card))
          })}
        </View>
      </View>
    )
  }

  const myPlayer = getMyPlayer()
  const otherPlayers = gameState?.players.filter(p => p.id !== myPlayer?.id) || []

  return (
    <View style={{ minHeight: '100vh', background: 'linear-gradient(to bottom, #16a34a, #15803d)' }}>
      {/* 顶部信息栏 */}
      <View style={{ 
        backgroundColor: '#166534', 
        padding: '12px 16px', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between' 
      }}
      >
        <View>
          <Text style={{ color: '#fff', fontSize: '14px' }}>房间号: {roomId || '100001'}</Text>
          <Text style={{ color: '#fff', fontSize: '12px', opacity: 0.75 }}>
            {roomType === 'single' ? '单人对战' : '多人对战'}
          </Text>
        </View>
        <Button size="sm" variant="destructive" onClick={handleLeaveRoom}>
          离开
        </Button>
      </View>

      {loading && (
        <View style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '200px' }}>
          <Text style={{ color: '#fff', fontSize: '16px' }}>加载中...</Text>
        </View>
      )}

      {/* 游戏主界面 */}
      {!loading && gameState && !isLandscape && (
        <View style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 56px)' }}>
          {/* 竖屏布局 */}
          {/* 底牌区域 */}
          {renderBottomCards()}

          {/* 对手区域 */}
          <View style={{ display: 'flex', justifyContent: 'center', gap: '32px', padding: '16px 0' }}>
            {otherPlayers.map(player => renderPlayerArea(player))}
          </View>

          {/* 中央出牌区域 */}
          <View
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: '120px'
            }}
          >
            {/* 倒计时显示 */}
            {gameState.status === 'playing' && (
              <View
                style={{
                  position: 'absolute',
                  top: '16px',
                  right: '16px',
                  backgroundColor: countdown <= 10 ? '#ef4444' : '#fbbf24',
                  borderRadius: '20px',
                  padding: '8px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <Text style={{ color: '#fff', fontSize: '16px', fontWeight: 'bold' }}>
                  ⏱ {countdown}s
                </Text>
              </View>
            )}
            
            {gameState.lastPlay && gameState.lastPlay.cards.length > 0 && (
              <View style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <Text style={{ color: '#fff', fontSize: '12px', opacity: 0.75, marginBottom: '8px' }}>
                  {gameState.players.find(p => p.id === gameState.lastPlay?.playerId)?.nickname} 出牌:
                </Text>
                {renderPlayedCards(gameState.lastPlay.cards)}
              </View>
            )}
            
            {callingPhase && (
              <View style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <Text style={{ color: '#fff', fontSize: '16px', marginBottom: '16px' }}>是否叫地主？</Text>
                <View style={{ display: 'flex', gap: '16px' }}>
                  <Button 
                    style={{ backgroundColor: '#f59e0b' }}
                    onClick={() => handleCall(true)}
                  >
                    <Text style={{ color: '#fff' }}>叫地主</Text>
                  </Button>
                  <Button variant="outline" onClick={() => handleCall(false)}>
                    <Text style={{ color: '#16a34a' }}>不叫</Text>
                  </Button>
                </View>
              </View>
            )}
          </View>

          {/* 自己的信息 */}
          {myPlayer && (
            <View style={{ display: 'flex', justifyContent: 'center', padding: '8px 0' }}>
              {renderPlayerArea(myPlayer)}
            </View>
          )}

          {/* 手牌区域 */}
          {renderHandCards()}

          {/* 底部操作按钮 */}
          <View style={{ backgroundColor: '#166534', padding: '12px 16px' }}>
            {gameState.status === 'playing' && isMyTurn() ? (
              <View style={{ display: 'flex', gap: '8px' }}>
                <Button 
                  style={{ flex: 1, backgroundColor: '#f59e0b' }}
                  onClick={handlePlay}
                >
                  <Text style={{ color: '#fff' }}>出牌</Text>
                </Button>
                <Button 
                  style={{ flex: 1 }}
                  variant="outline"
                  onClick={handlePass}
                  disabled={!gameState.lastPlay || gameState.lastPlay.playerId === myPlayer?.id}
                >
                  <Text style={{ color: '#fff' }}>不出</Text>
                </Button>
                <Button 
                  style={{ flex: 1 }}
                  variant="secondary"
                  onClick={() => setSelectedCards([])}
                >
                  <Text>重选</Text>
                </Button>
              </View>
            ) : gameState.status === 'waiting' ? (
              <Button 
                style={{ width: '100%', backgroundColor: '#f59e0b' }}
                onClick={startGame}
              >
                <Text style={{ color: '#fff', fontSize: '16px' }}>开始游戏</Text>
              </Button>
            ) : (
              <View style={{ textAlign: 'center' }}>
                <Text style={{ color: '#fff', opacity: 0.75 }}>
                  {gameState.status === 'calling' ? '等待叫地主...' : '等待对手出牌...'}
                </Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* 横屏布局 */}
      {!loading && gameState && isLandscape && (
        <View style={{ display: 'flex', flexDirection: 'row', height: 'calc(100vh - 56px)' }}>
          {/* 左侧对手 */}
          <View style={{ 
            width: '120px', 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px 8px'
          }}
          >
            {otherPlayers[0] && renderPlayerArea(otherPlayers[0])}
          </View>

          {/* 中央区域 */}
          <View style={{ 
            flex: 1, 
            display: 'flex', 
            flexDirection: 'column',
            position: 'relative'
          }}
          >
            {/* 顶部信息栏 */}
            <View style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center',
              padding: '8px 16px'
            }}
            >
              {/* 底牌 */}
              <View style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {renderBottomCards()}
              </View>
              
              {/* 倒计时 */}
              {gameState.status === 'playing' && (
                <View
                  style={{
                    backgroundColor: countdown <= 10 ? '#ef4444' : '#fbbf24',
                    borderRadius: '20px',
                    padding: '6px 12px'
                  }}
                >
                  <Text style={{ color: '#fff', fontSize: '14px', fontWeight: 'bold' }}>
                    ⏱ {countdown}s
                  </Text>
                </View>
              )}
            </View>

            {/* 右侧对手（显示在中央右上角） */}
            {otherPlayers[1] && (
              <View style={{ 
                position: 'absolute', 
                top: '60px', 
                right: '20px',
                zIndex: 10
              }}
              >
                {renderPlayerArea(otherPlayers[1])}
              </View>
            )}

            {/* 中央出牌区域 */}
            <View
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              {gameState.lastPlay && gameState.lastPlay.cards.length > 0 && (
                <View style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <Text style={{ color: '#fff', fontSize: '12px', opacity: 0.75, marginBottom: '8px' }}>
                    {gameState.players.find(p => p.id === gameState.lastPlay?.playerId)?.nickname} 出牌:
                  </Text>
                  {renderPlayedCards(gameState.lastPlay.cards)}
                </View>
              )}
              
              {callingPhase && (
                <View style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <Text style={{ color: '#fff', fontSize: '16px', marginBottom: '16px' }}>是否叫地主？</Text>
                  <View style={{ display: 'flex', gap: '16px' }}>
                    <Button 
                      style={{ backgroundColor: '#f59e0b' }}
                      onClick={() => handleCall(true)}
                    >
                      <Text style={{ color: '#fff' }}>叫地主</Text>
                    </Button>
                    <Button variant="outline" onClick={() => handleCall(false)}>
                      <Text style={{ color: '#16a34a' }}>不叫</Text>
                    </Button>
                  </View>
                </View>
              )}
            </View>

            {/* 自己的信息 */}
            {myPlayer && (
              <View style={{ 
                position: 'absolute', 
                bottom: '140px',
                left: '50%',
                transform: 'translateX(-50%)'
              }}
              >
                {renderPlayerArea(myPlayer)}
              </View>
            )}

            {/* 手牌区域 */}
            {renderHandCards()}

            {/* 底部操作按钮 */}
            <View style={{ backgroundColor: '#166534', padding: '8px 16px' }}>
              {gameState.status === 'playing' && isMyTurn() ? (
                <View style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                  <Button 
                    style={{ backgroundColor: '#f59e0b', minWidth: '80px' }}
                    onClick={handlePlay}
                  >
                    <Text style={{ color: '#fff' }}>出牌</Text>
                  </Button>
                  <Button 
                    style={{ minWidth: '80px' }}
                    variant="outline"
                    onClick={handlePass}
                    disabled={!gameState.lastPlay || gameState.lastPlay.playerId === myPlayer?.id}
                  >
                    <Text style={{ color: '#fff' }}>不出</Text>
                  </Button>
                  <Button 
                    style={{ minWidth: '80px' }}
                    variant="secondary"
                    onClick={() => setSelectedCards([])}
                  >
                    <Text>重选</Text>
                  </Button>
                </View>
              ) : gameState.status === 'waiting' ? (
                <Button 
                  style={{ width: '100%', backgroundColor: '#f59e0b' }}
                  onClick={startGame}
                >
                  <Text style={{ color: '#fff', fontSize: '14px' }}>开始游戏</Text>
                </Button>
              ) : (
                <View style={{ textAlign: 'center' }}>
                  <Text style={{ color: '#fff', opacity: 0.75, fontSize: '12px' }}>
                    {gameState.status === 'calling' ? '等待叫地主...' : '等待对手出牌...'}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>
      )}

      {/* 等待开始状态 */}
      {!loading && !gameState && (
        <View style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '256px' }}>
          <Text style={{ color: '#fff', fontSize: '16px', marginBottom: '16px' }}>准备开始游戏...</Text>
          <Button 
            style={{ backgroundColor: '#f59e0b' }}
            onClick={startGame}
          >
            <Text style={{ color: '#fff' }}>开始游戏</Text>
          </Button>
        </View>
      )}
    </View>
  )
}

export default RoomPage
