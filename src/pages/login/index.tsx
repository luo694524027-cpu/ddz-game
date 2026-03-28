import { View, Text } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import type { FC } from 'react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

const LoginPage: FC = () => {
  useLoad(() => {
    console.log('Login page loaded.')
  })

  const handleWeChatLogin = async () => {
    try {
      // 获取微信登录凭证
      const { code } = await Taro.login()
      console.log('微信登录code:', code)
      
      // TODO: 调用后端登录接口
      // const result = await Network.request({
      //   url: '/api/auth/login',
      //   method: 'POST',
      //   data: { code }
      // })
      
      // 模拟登录成功
      Taro.setStorageSync('token', 'mock_token')
      Taro.setStorageSync('userInfo', {
        id: 1,
        nickname: '测试用户',
        avatar: '',
        beans: 1000
      })
      
      // 跳转到大厅
      Taro.switchTab({ url: '/pages/lobby/index' })
    } catch (error) {
      console.error('登录失败:', error)
      Taro.showToast({
        title: '登录失败',
        icon: 'error'
      })
    }
  }

  return (
    <View className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-b from-green-600 to-green-700">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl text-green-600">欢乐斗地主</CardTitle>
          <CardDescription>多人在线斗地主游戏</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <View className="text-center mb-6">
            <Text className="block text-4xl mb-2">🃏</Text>
            <Text className="block text-sm text-gray-500">
              登录后即可开始游戏
            </Text>
          </View>
          
          <Button
            className="w-full bg-green-600 hover:bg-green-700"
            size="lg"
            onClick={handleWeChatLogin}
          >
            <Text className="text-white">微信一键登录</Text>
          </Button>
          
          <View className="text-center text-xs text-gray-400 mt-4">
            <Text>登录即表示同意</Text>
            <Text className="text-green-600">《用户协议》</Text>
            <Text>和</Text>
            <Text className="text-green-600">《隐私政策》</Text>
          </View>
        </CardContent>
      </Card>
    </View>
  )
}

export default LoginPage
