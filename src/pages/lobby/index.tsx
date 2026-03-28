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

interface Room {
  id: number
  room_number: string
  creator_id: number
  status: 'waiting' | 'playing'
  base_beans: number
  current_players: number
  max_players: number
}

const LobbyPage: FC = () => {
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(false)

  useLoad(() => {
    console.log('Lobby page loaded.')
  })

  useDidShow(() => {
    fetchRooms()
  })

  const fetchRooms = async () => {
    setLoading(true)
    try {
      // 调用后端接口获取房间列表
      const res = await Network.request({ url: '/api/rooms' })
      console.log('房间列表响应:', res.data)
      
      if (res.data?.code === 200 && res.data?.data) {
        setRooms(res.data.data)
      } else {
        // 如果接口失败，使用模拟数据
        console.log('使用模拟数据')
        setRooms(getMockRooms())
      }
    } catch (error) {
      console.error('获取房间列表失败:', error)
      // 接口失败时使用模拟数据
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
      current_players: 2,
      max_players: 3
    },
    {
      id: 2,
      room_number: '100002',
      creator_id: 2,
      status: 'waiting',
      base_beans: 200,
      current_players: 1,
      max_players: 3
    }
  ]

  const handleCreateRoom = async () => {
    try {
      const userInfo = Taro.getStorageSync('userInfo')
      const userId = userInfo?.id || 1
      
      // 调用后端接口创建房间
      const res = await Network.request({
        url: '/api/rooms',
        method: 'POST',
        data: { creatorId: userId, baseBeans: 100 }
      })
      
      console.log('创建房间响应:', res.data)
      
      if (res.data?.code === 200 && res.data?.data) {
        const roomId = res.data.data.id
        Taro.showToast({
          title: '创建成功',
          icon: 'success'
        })
        // 跳转到游戏房间
        setTimeout(() => {
          Taro.navigateTo({ url: `/pages/room/index?roomId=${roomId}` })
        }, 500)
      } else {
        // 接口失败，使用模拟跳转
        Taro.navigateTo({ url: '/pages/room/index?roomId=1' })
      }
    } catch (error) {
      console.error('创建房间失败:', error)
      // 接口失败，使用模拟跳转
      Taro.navigateTo({ url: '/pages/room/index?roomId=1' })
    }
  }

  const handleJoinRoom = (roomId: number, status: string) => {
    if (status === 'playing') {
      Taro.showToast({
        title: '游戏进行中，无法加入',
        icon: 'none'
      })
      return
    }
    
    Taro.navigateTo({ url: `/pages/room/index?roomId=${roomId}` })
  }

  const getUserInfo = () => {
    const userInfo = Taro.getStorageSync('userInfo')
    return userInfo || { nickname: '游客', beans: 0 }
  }

  const userInfo = getUserInfo()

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
                <Text className="text-sm text-amber-600">{userInfo.beans} 欢乐豆</Text>
              </View>
            </View>
          </View>
          <Button size="sm" variant="outline">充值</Button>
        </View>
      </View>

      {/* 快速开始 */}
      <View className="bg-white p-4 mb-2">
        <Button
          className="w-full bg-green-600 hover:bg-green-700"
          size="lg"
          onClick={handleCreateRoom}
        >
          <Text className="text-white text-lg">快速开始</Text>
        </Button>
      </View>

      {/* 房间列表 */}
      <View className="p-4">
        <View className="flex items-center justify-between mb-4">
          <Text className="text-xl font-semibold text-gray-800">房间列表</Text>
          <Button size="sm" variant="ghost" onClick={fetchRooms}>
            刷新
          </Button>
        </View>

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
            {rooms.map((room) => (
              <Card key={room.id} className="cursor-pointer" onClick={() => handleJoinRoom(room.id, room.status)}>
                <CardContent className="p-4">
                  <View className="flex items-center justify-between">
                    <View>
                      <View className="flex items-center mb-2">
                        <Text className="text-lg font-semibold text-gray-800 mr-2">
                          房间 {room.room_number}
                        </Text>
                        <Badge variant={room.status === 'waiting' ? 'default' : 'secondary'}>
                          {room.status === 'waiting' ? '等待中' : '游戏中'}
                        </Badge>
                      </View>
                      <View className="flex items-center text-sm text-gray-600">
                        <Text className="mr-4">底注: {room.base_beans} 豆</Text>
                        <Text>人数: {room.current_players}/{room.max_players}</Text>
                      </View>
                    </View>
                    <Button
                      size="sm"
                      disabled={room.status === 'playing'}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleJoinRoom(room.id, room.status)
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
