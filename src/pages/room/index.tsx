import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useLoad, useRouter, useDidShow } from '@tarojs/taro'
import type { FC } from 'react'
import { useState } from 'react'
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
}

const RoomPage: FC = () => {
  const router = useRouter()
  const { roomId, roomType } = router.params
  
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [selectedCards, setSelectedCards] = useState<Card[]>([])
  const [loading, setLoading] = useState(false)
  const [callingPhase, setCallingPhase] = useState(false)

  useLoad(() => {
    console.log('Room page loaded, roomId:', roomId, 'roomType:', roomType)
  })

  useDidShow(() => {
    // 单人模式自动开始游戏
    if (roomType === 'single') {
      startGame()
    }
  })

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
      
      // 游戏API直接返回游戏状态对象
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
      
      // 游戏API直接返回游戏状态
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
      
      // 处理AI叫地主返回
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
      
      // 处理返回格式：{success: true, gameState: {...}} 或 {winner: ..., gameState: {...}}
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

  // 获取卡牌颜色
  const getCardColor = (card: Card): string => {
    if (card.suit === 'joker') {
      return card.value === 17 ? 'text-red-500' : 'text-gray-800'
    }
    return ['heart', 'diamond'].includes(card.suit) ? 'text-red-500' : 'text-gray-800'
  }

  // 获取卡牌背景
  const getCardBg = (card: Card): string => {
    if (card.suit === 'joker') {
      return card.value === 17 ? 'bg-gradient-to-br from-red-100 to-red-200' : 'bg-gradient-to-br from-gray-100 to-gray-200'
    }
    return 'bg-white'
  }

  // 渲染卡牌
  const renderCard = (card: Card, isSelected: boolean = false, onClick?: () => void) => (
    <View 
      key={`${card.suit}-${card.rank}`}
      className={`w-10 h-14 rounded-lg shadow-md flex flex-col items-center justify-center m-1 ${getCardBg(card)} ${isSelected ? 'ring-2 ring-blue-500 -translate-y-2' : ''}`}
      onClick={onClick}
    >
      <Text className={`text-xs font-bold ${getCardColor(card)}`}>
        {card.display}
      </Text>
    </View>
  )

  // 渲染玩家区域
  const renderPlayerArea = (player: Player, _position: 'top' | 'left' | 'right' | 'bottom') => {
    const isCurrentPlayer = gameState && gameState.players[gameState.currentPlayerIndex]?.id === player.id
    
    return (
      <View className={`flex flex-col items-center ${isCurrentPlayer ? 'opacity-100' : 'opacity-75'}`}>
        <View className={`w-14 h-14 rounded-full ${player.isLandlord ? 'bg-amber-100 border-2 border-amber-400' : 'bg-gray-100'} flex items-center justify-center mb-1`}>
          <Text className="text-2xl">{player.isAI ? '🤖' : '👤'}</Text>
          {player.isLandlord && (
            <View className="absolute -top-1 -right-1 bg-amber-500 rounded-full px-1">
              <Text className="text-xs text-white">地主</Text>
            </View>
          )}
        </View>
        <Text className="text-white text-xs mb-1">{player.nickname}</Text>
        <Badge variant={isCurrentPlayer ? 'default' : 'secondary'}>
          {player.cardCount} 张
        </Badge>
      </View>
    )
  }

  const myPlayer = getMyPlayer()
  const otherPlayers = gameState?.players.filter(p => p.id !== myPlayer?.id) || []

  return (
    <View className="min-h-screen bg-gradient-to-b from-green-600 to-green-700">
      {/* 顶部信息栏 */}
      <View className="bg-green-800 p-4 flex items-center justify-between">
        <View className="text-white">
          <Text className="block text-sm">房间号: {roomId || '100001'}</Text>
          <Text className="block text-xs opacity-75">
            {roomType === 'single' ? '单人对战' : '多人对战'}
          </Text>
        </View>
        <Button size="sm" variant="destructive" onClick={handleLeaveRoom}>
          离开
        </Button>
      </View>

      {loading && (
        <View className="flex items-center justify-center h-64">
          <Text className="text-white text-lg">加载中...</Text>
        </View>
      )}

      {/* 游戏主界面 */}
      {!loading && gameState && (
        <View className="flex flex-col h-full">
          {/* 底牌区域 */}
          {gameState.bottomCards.length > 0 && (
            <View className="flex justify-center py-2">
              <Text className="text-white text-sm mr-2">底牌:</Text>
              {gameState.bottomCards.map(card => renderCard(card))}
            </View>
          )}

          {/* 对手区域 - 上方 */}
          <View className="flex justify-center gap-8 py-4">
            {otherPlayers.slice(0, 2).map(player => renderPlayerArea(player, 'top'))}
          </View>

          {/* 中央牌桌区域 - 上家出的牌 */}
          <View className="flex justify-center items-center min-h-32">
            {gameState.lastPlay && gameState.lastPlay.cards.length > 0 && (
              <View className="flex flex-col items-center">
                <Text className="text-white text-xs mb-2 opacity-75">
                  {gameState.players.find(p => p.id === gameState.lastPlay?.playerId)?.nickname} 出牌:
                </Text>
                <View className="flex flex-wrap justify-center">
                  {gameState.lastPlay.cards.map(card => renderCard(card))}
                </View>
              </View>
            )}
            
            {callingPhase && (
              <View className="flex flex-col items-center">
                <Text className="text-white text-lg mb-4">是否叫地主？</Text>
                <View className="flex gap-4">
                  <Button 
                    className="bg-amber-500 hover:bg-amber-600"
                    onClick={() => handleCall(true)}
                  >
                    <Text className="text-white">叫地主</Text>
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={() => handleCall(false)}
                  >
                    <Text className="text-green-600">不叫</Text>
                  </Button>
                </View>
              </View>
            )}
          </View>

          {/* 自己的手牌区域 */}
          <View className="flex-1" />

          {/* 我的信息 */}
          {myPlayer && (
            <View className="flex justify-center py-2">
              {renderPlayerArea(myPlayer, 'bottom')}
            </View>
          )}

          {/* 手牌区域 */}
          <View className="bg-green-800 bg-opacity-50 p-4">
            <ScrollView scrollX className="whitespace-nowrap">
              <View className="flex justify-center">
                {myPlayer?.cards.map(card => 
                  renderCard(
                    card, 
                    selectedCards.some(c => c.suit === card.suit && c.rank === card.rank && c.value === card.value),
                    () => toggleCardSelection(card)
                  )
                )}
              </View>
            </ScrollView>
          </View>

          {/* 底部操作按钮 */}
          <View className="bg-green-800 p-4">
            {gameState.status === 'playing' && isMyTurn() ? (
              <View className="flex gap-2">
                <Button 
                  className="flex-1 bg-amber-500 hover:bg-amber-600"
                  onClick={handlePlay}
                >
                  <Text className="text-white">出牌</Text>
                </Button>
                <Button 
                  className="flex-1"
                  variant="outline"
                  onClick={handlePass}
                  disabled={!gameState.lastPlay || gameState.lastPlay.playerId === myPlayer?.id}
                >
                  <Text className="text-white">不出</Text>
                </Button>
                <Button 
                  className="flex-1"
                  variant="secondary"
                  onClick={() => setSelectedCards([])}
                >
                  <Text>重选</Text>
                </Button>
              </View>
            ) : gameState.status === 'waiting' ? (
              <Button 
                className="w-full bg-amber-500 hover:bg-amber-600"
                onClick={startGame}
              >
                <Text className="text-white text-lg">开始游戏</Text>
              </Button>
            ) : (
              <View className="text-center">
                <Text className="text-white opacity-75">
                  {gameState.status === 'calling' ? '等待叫地主...' : '等待对手出牌...'}
                </Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* 等待开始状态 */}
      {!loading && !gameState && (
        <View className="flex flex-col items-center justify-center h-64">
          <Text className="text-white text-lg mb-4">准备开始游戏...</Text>
          <Button 
            className="bg-amber-500 hover:bg-amber-600"
            onClick={startGame}
          >
            <Text className="text-white">开始游戏</Text>
          </Button>
        </View>
      )}
    </View>
  )
}

export default RoomPage
