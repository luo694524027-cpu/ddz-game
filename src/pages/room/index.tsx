import { View, Text } from '@tarojs/components'
import Taro, { useLoad, useRouter } from '@tarojs/taro'
import type { FC } from 'react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'

const RoomPage: FC = () => {
  const router = useRouter()
  const { roomId } = router.params
  const [gameState, setGameState] = useState<'waiting' | 'calling' | 'playing'>('waiting')

  useLoad(() => {
    console.log('Room page loaded, roomId:', roomId)
  })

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

  const handleReady = () => {
    setGameState('calling')
    Taro.showToast({ title: '准备成功', icon: 'success' })
  }

  return (
    <View className="min-h-screen bg-gradient-to-b from-green-600 to-green-700">
      {/* 顶部信息栏 */}
      <View className="bg-green-800 p-4 flex items-center justify-between">
        <View className="text-white">
          <Text className="block text-sm">房间号: {roomId || '100001'}</Text>
          <Text className="block text-xs opacity-75">底注: 100 欢乐豆</Text>
        </View>
        <Button size="sm" variant="destructive" onClick={handleLeaveRoom}>
          离开
        </Button>
      </View>

      {/* 对手区域 - 上方 */}
      <View className="flex justify-center py-8">
        <View className="bg-white bg-opacity-20 rounded-lg p-4 w-32 text-center">
          <View className="w-16 h-16 rounded-full bg-gray-300 mx-auto mb-2 flex items-center justify-center">
            <Text className="text-2xl">👤</Text>
          </View>
          <Text className="block text-white text-sm">对手 1</Text>
          <Text className="block text-white text-xs opacity-75">等待中...</Text>
        </View>
      </View>

      {/* 中央牌桌区域 */}
      <View className="flex justify-center items-center h-48">
        <View className="bg-green-800 bg-opacity-50 rounded-full w-64 h-48 flex items-center justify-center">
          {gameState === 'waiting' ? (
            <Text className="text-white text-lg">等待玩家加入...</Text>
          ) : gameState === 'calling' ? (
            <View className="space-y-2">
              <Text className="block text-white text-lg text-center">叫地主阶段</Text>
              <View className="flex gap-2">
                <Button size="sm" variant="secondary">叫地主</Button>
                <Button size="sm" variant="outline">不叫</Button>
              </View>
            </View>
          ) : (
            <Text className="text-white text-lg">游戏进行中</Text>
          )}
        </View>
      </View>

      {/* 自己的手牌区域 */}
      <View className="fixed bottom-20 left-0 right-0 p-4">
        <View className="bg-white bg-opacity-10 rounded-lg p-4">
          <View className="flex flex-wrap justify-center gap-1">
            {Array.from({ length: 17 }).map((_, i) => (
              <View key={i} className="w-8 h-12 bg-white rounded shadow">
                <Text className="text-xs text-center block mt-2">牌</Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* 底部操作按钮 */}
      <View className="fixed bottom-0 left-0 right-0 p-4 bg-green-800">
        {gameState === 'waiting' ? (
          <Button className="w-full bg-amber-500 hover:bg-amber-600" onClick={handleReady}>
            <Text className="text-white">准备</Text>
          </Button>
        ) : (
          <View className="flex gap-2">
            <Button className="flex-1" variant="secondary">
              <Text>出牌</Text>
            </Button>
            <Button className="flex-1" variant="outline">
              <Text className="text-white">不出</Text>
            </Button>
            <Button className="flex-1" variant="outline">
              <Text className="text-white">提示</Text>
            </Button>
          </View>
        )}
      </View>
    </View>
  )
}

export default RoomPage
