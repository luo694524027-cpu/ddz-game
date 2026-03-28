import { View, Text } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import type { FC } from 'react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
} from '@/components/ui/card'

const ProfilePage: FC = () => {
  useLoad(() => {
    console.log('Profile page loaded.')
  })

  const userInfo = Taro.getStorageSync('userInfo') || {
    nickname: '游客',
    avatar: '',
    beans: 1000,
    level: 1,
    experience: 0
  }

  const handleLogout = () => {
    Taro.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          Taro.removeStorageSync('token')
          Taro.removeStorageSync('userInfo')
          Taro.redirectTo({ url: '/pages/login/index' })
        }
      }
    })
  }

  return (
    <View className="min-h-screen bg-gray-50 p-4">
      {/* 用户信息卡片 */}
      <Card className="mb-4">
        <CardContent className="p-6">
          <View className="flex items-center">
            <View className="w-20 h-20 rounded-full bg-gray-200 flex items-center justify-center mr-4">
              <Text className="text-4xl">👤</Text>
            </View>
            <View className="flex-1">
              <Text className="block text-xl font-semibold text-gray-800 mb-1">
                {userInfo.nickname}
              </Text>
              <View className="flex items-center mb-2">
                <Text className="text-amber-500 mr-1">💰</Text>
                <Text className="text-lg text-amber-600">{userInfo.beans} 欢乐豆</Text>
              </View>
              <View className="flex items-center">
                <Text className="text-sm text-gray-500 mr-2">等级: Lv.{userInfo.level}</Text>
                <Text className="text-sm text-gray-400">经验: {userInfo.experience}</Text>
              </View>
            </View>
          </View>
        </CardContent>
      </Card>

      {/* 功能列表 */}
      <Card className="mb-4">
        <CardContent className="p-0">
          {[
            { icon: '🎁', title: '每日签到', desc: '领取奖励' },
            { icon: '📊', title: '游戏统计', desc: '查看详细数据' },
            { icon: '⚙️', title: '游戏设置', desc: '音效、通知等' },
            { icon: '❓', title: '游戏规则', desc: '斗地主玩法说明' },
            { icon: '📞', title: '联系客服', desc: '问题反馈' },
          ].map((item, index) => (
            <View
              key={index}
              className="flex items-center justify-between p-4 border-b border-gray-100 last:border-0"
            >
              <View className="flex items-center">
                <Text className="text-2xl mr-3">{item.icon}</Text>
                <View>
                  <Text className="block text-gray-800">{item.title}</Text>
                  <Text className="text-xs text-gray-400">{item.desc}</Text>
                </View>
              </View>
              <Text className="text-gray-400">›</Text>
            </View>
          ))}
        </CardContent>
      </Card>

      {/* 退出登录 */}
      <Button
        className="w-full"
        variant="outline"
        onClick={handleLogout}
      >
        退出登录
      </Button>
    </View>
  )
}

export default ProfilePage
