import { View, Text } from '@tarojs/components'
import Taro, { useLoad, useDidShow } from '@tarojs/taro'
import type { FC } from 'react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Network } from '@/network'

type GameMode = 'beans' | 'points'
type RoomType = 'single' | 'multi'

interface Room {
  id: number
  room_number: string
  creator_id: number
  status: 'waiting' | 'playing' | 'finished'
  base_beans: number
  base_points: number
  current_players: number
  max_players: number
  game_mode: GameMode
  room_type: RoomType
}

interface UserInfo {
  id: number
  nickname: string
  beans: number
  points: number
  avatar?: string
}

const LobbyPage: FC = () => {
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(false)
  const [gameMode, setGameMode] = useState<GameMode>('beans')
  const [showModeSelector, setShowModeSelector] = useState(false)

  useLoad(() => {
    console.log('Lobby page loaded.')
  })

  useDidShow(() => {
    fetchRooms()
  })

  const fetchRooms = async (mode?: GameMode) => {
    setLoading(true)
    try {
      const res = await Network.request({ 
        url: '/api/rooms',
        data: mode ? { gameMode: mode } : {}
      })
      console.log('房间列表响应:', res.data)
      
      if (res.data?.code === 200 && res.data?.data) {
        setRooms(res.data.data)
      } else {
        setRooms(getMockRooms())
      }
    } catch (error) {
      console.error('获取房间列表失败:', error)
      setRooms(getMockRooms())
    } finally {
      setLoading(false)
    }
  }

  const getMockRooms = (): Room[] => [
    {
      id: 1,
      room_number: '100001',
      creator_id: 1,
      status: 'waiting',
      base_beans: 100,
      base_points: 0,
      current_players: 2,
      max_players: 3,
      game_mode: 'beans',
      room_type: 'multi'
    },
    {
      id: 2,
      room_number: '100002',
      creator_id: 2,
      status: 'waiting',
      base_beans: 0,
      base_points: 200,
      current_players: 1,
      max_players: 3,
      game_mode: 'points',
      room_type: 'single'
    }
  ]

  const handleCreateRoom = async (mode: GameMode, type: RoomType) => {
    try {
      const userInfo = Taro.getStorageSync('userInfo')
      const userId = userInfo?.id || 1
      const stake = mode === 'beans' ? 100 : 50 // 欢乐豆底注100，积分底注50
      
      const res = await Network.request({
        url: '/api/rooms',
        method: 'POST',
        data: { 
          creatorId: userId, 
          baseStake: stake,
          gameMode: mode,
          roomType: type
        }
      })
      
      console.log('创建房间响应:', res.data)
      
      if (res.data?.code === 200 && res.data?.data) {
        const roomId = res.data.data.id
        Taro.showToast({
          title: '创建成功',
          icon: 'success'
        })
        setTimeout(() => {
          Taro.navigateTo({ url: `/pages/room/index?roomId=${roomId}&roomType=${type}` })
        }, 500)
      } else {
        throw new Error(res.data?.message || '创建失败')
      }
    } catch (error) {
      console.error('创建房间失败:', error)
      Taro.showToast({
        title: error.message || '创建失败',
        icon: 'error'
      })
    }
  }

  const handleJoinRoom = async (room: Room) => {
    if (room.status !== 'waiting') {
      Taro.showToast({
        title: '游戏进行中，无法加入',
        icon: 'none'
      })
      return
    }

    // 欢乐豆模式需要检查余额
    if (room.game_mode === 'beans') {
      const userInfo = getUserInfo()
      if (userInfo.beans < room.base_beans) {
        Taro.showToast({
          title: '欢乐豆不足',
          icon: 'none'
        })
        return
      }
    }
    // 积分模式不需要检查余额
    
    Taro.navigateTo({ url: `/pages/room/index?roomId=${room.id}&roomType=${room.room_type}` })
  }

  const getUserInfo = (): UserInfo => {
    const userInfo = Taro.getStorageSync('userInfo')
    return userInfo || { nickname: '游客', beans: 0, points: 0 }
  }

  const userInfo = getUserInfo()

  const handleModeChange = (mode: GameMode) => {
    setGameMode(mode)
    setShowModeSelector(false)
    fetchRooms(mode)
  }

  return (
    <View className="min-h-screen bg-gray-50">
      {/* 用户信息栏 */}
      <View className="bg-white p-4 mb-2">
        <View className="flex items-center justify-between">
          <View className="flex items-center">
            <View className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center mr-3">
              <Text className="text-2xl">👤</Text>
            </View>
            <View>
              <Text className="block text-lg font-semibold text-gray-800">{userInfo.nickname}</Text>
              <View className="flex items-center mt-1">
                <Text className="text-amber-500 mr-1">💰</Text>
                <Text className="text-sm text-amber-600 mr-3">{userInfo.beans || 0} 豆</Text>
                <Text className="text-blue-500 mr-1">⭐</Text>
                <Text className="text-sm text-blue-600">{userInfo.points || 0} 分</Text>
              </View>
            </View>
          </View>
          <Button size="sm" variant="outline">充值</Button>
        </View>
      </View>

      {/* 单人对战入口 */}
      <View className="bg-white p-4 mb-2">
        <View className="flex items-center mb-3">
          <Text className="text-xl mr-2">🤖</Text>
          <Text className="text-lg font-semibold text-gray-800">单人对战</Text>
        </View>
        <Text className="block text-sm text-gray-500 mb-3">
          与AI机器人对战，随时随地开始游戏
        </Text>
        <View className="flex gap-3">
          <Button
            className="flex-1 bg-amber-500 hover:bg-amber-600"
            size="lg"
            onClick={() => handleCreateRoom('beans', 'single')}
          >
            <Text className="text-white">💰 欢乐豆模式</Text>
          </Button>
          <Button
            className="flex-1 bg-blue-500 hover:bg-blue-600"
            size="lg"
            onClick={() => handleCreateRoom('points', 'single')}
          >
            <Text className="text-white">⭐ 积分模式</Text>
          </Button>
        </View>
      </View>

      {/* 多人对战入口 */}
      <View className="bg-white p-4 mb-2">
        <View className="flex items-center mb-3">
          <Text className="text-xl mr-2">👥</Text>
          <Text className="text-lg font-semibold text-gray-800">多人对战</Text>
        </View>
        <Text className="block text-sm text-gray-500 mb-3">
          创建房间邀请好友一起玩
        </Text>
        <View className="flex gap-3">
          <Button
            className="flex-1 bg-green-500 hover:bg-green-600"
            size="lg"
            onClick={() => handleCreateRoom('beans', 'multi')}
          >
            <Text className="text-white">💰 欢乐豆模式</Text>
          </Button>
          <Button
            className="flex-1 bg-purple-500 hover:bg-purple-600"
            size="lg"
            onClick={() => handleCreateRoom('points', 'multi')}
          >
            <Text className="text-white">⭐ 积分模式</Text>
          </Button>
        </View>
      </View>

      {/* 游戏模式选择 */}
      <View className="bg-white p-4 mb-2">
        <View className="flex items-center justify-between mb-2">
          <Text className="text-gray-600">房间列表</Text>
          <View 
            className="flex items-center bg-gray-100 rounded-full p-1"
            onClick={() => setShowModeSelector(!showModeSelector)}
          >
            <View 
              className={`px-4 py-1 rounded-full ${gameMode === 'beans' ? 'bg-amber-500' : ''}`}
              onClick={() => handleModeChange('beans')}
            >
              <Text className={gameMode === 'beans' ? 'text-white' : 'text-gray-600'}>欢乐豆</Text>
            </View>
            <View 
              className={`px-4 py-1 rounded-full ${gameMode === 'points' ? 'bg-blue-500' : ''}`}
              onClick={() => handleModeChange('points')}
            >
              <Text className={gameMode === 'points' ? 'text-white' : 'text-gray-600'}>积分</Text>
            </View>
          </View>
        </View>
        
        {/* 模式说明 */}
        <View className="bg-gray-50 rounded-lg p-2 mb-3">
          {gameMode === 'beans' ? (
            <Text className="text-xs text-gray-500">
              💰 欢乐豆模式：使用欢乐豆下注，赢家赢得所有底注
            </Text>
          ) : (
            <Text className="text-xs text-gray-500">
              ⭐ 积分模式：每局从0开始，赢家获得积分奖励，输家不扣分
            </Text>
          )}
        </View>
      </View>

      {/* 房间列表 */}
      <View className="p-4">
        {loading ? (
          <View className="text-center py-8">
            <Text className="text-gray-400">加载中...</Text>
          </View>
        ) : rooms.length === 0 ? (
          <View className="text-center py-8">
            <Text className="text-gray-400">暂无房间，快去创建一个吧！</Text>
          </View>
        ) : (
          <View className="space-y-3">
            {rooms.filter(r => r.game_mode === gameMode).map((room) => (
              <Card key={room.id} className="cursor-pointer" onClick={() => handleJoinRoom(room)}>
                <CardContent className="p-4">
                  <View className="flex items-center justify-between">
                    <View>
                      <View className="flex items-center mb-2">
                        <Text className="text-lg font-semibold text-gray-800 mr-2">
                          房间 {room.room_number}
                        </Text>
                        <Badge variant={room.room_type === 'single' ? 'default' : 'secondary'}>
                          {room.room_type === 'single' ? '单人' : '多人'}
                        </Badge>
                        <Badge 
                          className="ml-2"
                          variant={room.status === 'waiting' ? 'default' : 'secondary'}
                        >
                          {room.status === 'waiting' ? '等待中' : room.status === 'playing' ? '游戏中' : '已结束'}
                        </Badge>
                      </View>
                      <View className="flex items-center text-sm text-gray-600">
                        <Text className="mr-4">
                          {room.game_mode === 'beans' 
                            ? `底注: ${room.base_beans} 豆` 
                            : `奖励: ${room.base_points} 分`}
                        </Text>
                        <Text>人数: {room.current_players}/{room.max_players}</Text>
                      </View>
                    </View>
                    <Button
                      size="sm"
                      disabled={room.status !== 'waiting'}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleJoinRoom(room)
                      }}
                    >
                      加入
                    </Button>
                  </View>
                </CardContent>
              </Card>
            ))}
          </View>
        )}
      </View>
    </View>
  )
}

export default LobbyPage
