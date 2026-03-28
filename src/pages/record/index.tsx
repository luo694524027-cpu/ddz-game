import { View, Text } from '@tarojs/components'
import { useLoad } from '@tarojs/taro'
import type { FC } from 'react'
import { useState } from 'react'
import {
  Card,
  CardContent,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

interface GameRecord {
  id: number
  date: string
  result: 'win' | 'lose'
  isLandlord: boolean
  beansChange: number
}

const RecordPage: FC = () => {
  const [records] = useState<GameRecord[]>([
    { id: 1, date: '2024-01-15 14:30', result: 'win', isLandlord: true, beansChange: 300 },
    { id: 2, date: '2024-01-15 14:25', result: 'lose', isLandlord: false, beansChange: -100 },
    { id: 3, date: '2024-01-15 14:20', result: 'win', isLandlord: false, beansChange: 200 },
    { id: 4, date: '2024-01-15 14:15', result: 'lose', isLandlord: true, beansChange: -300 },
  ])

  useLoad(() => {
    console.log('Record page loaded.')
  })

  return (
    <View className="min-h-screen bg-gray-50 p-4">
      <View className="mb-6">
        <Text className="text-2xl font-bold text-gray-800">战绩统计</Text>
        <Text className="block text-sm text-gray-500 mt-1">最近的游戏记录</Text>
      </View>

      {/* 统计卡片 */}
      <View className="grid grid-cols-3 gap-3 mb-6">
        <View className="bg-white rounded-lg p-4 text-center">
          <Text className="block text-2xl font-bold text-green-600">12</Text>
          <Text className="block text-xs text-gray-500 mt-1">胜场</Text>
        </View>
        <View className="bg-white rounded-lg p-4 text-center">
          <Text className="block text-2xl font-bold text-red-600">8</Text>
          <Text className="block text-xs text-gray-500 mt-1">败场</Text>
        </View>
        <View className="bg-white rounded-lg p-4 text-center">
          <Text className="block text-2xl font-bold text-amber-600">60%</Text>
          <Text className="block text-xs text-gray-500 mt-1">胜率</Text>
        </View>
      </View>

      {/* 记录列表 */}
      <View className="space-y-3">
        {records.map((record) => (
          <Card key={record.id}>
            <CardContent className="p-4">
              <View className="flex items-center justify-between">
                <View>
                  <View className="flex items-center mb-1">
                    <Badge variant={record.result === 'win' ? 'default' : 'secondary'}>
                      {record.result === 'win' ? '胜利' : '失败'}
                    </Badge>
                    {record.isLandlord && (
                      <Badge variant="destructive" className="ml-2">地主</Badge>
                    )}
                  </View>
                  <Text className="text-sm text-gray-500">{record.date}</Text>
                </View>
                <View className="text-right">
                  <Text className={`text-xl font-bold ${record.beansChange > 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {record.beansChange > 0 ? '+' : ''}{record.beansChange}
                  </Text>
                  <Text className="text-xs text-gray-500">欢乐豆</Text>
                </View>
              </View>
            </CardContent>
          </Card>
        ))}
      </View>
    </View>
  )
}

export default RecordPage
