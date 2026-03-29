import { Controller, Post, Body, HttpException, HttpStatus } from '@nestjs/common';
import { AuthService } from './auth.service';
import { getSupabaseClient } from '../../storage/database/supabase-client';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  async login(@Body() body: { code: string }) {
    const { code } = body;
    
    if (!code) {
      throw new HttpException('缺少code参数', HttpStatus.BAD_REQUEST);
    }

    try {
      // 模拟微信登录（实际项目需要调用微信API获取openid）
      const openid = `mock_openid_${Date.now()}`;
      
      const client = getSupabaseClient();
      
      // 查询用户是否存在
      const { data: existingUser, error: queryError } = await client
        .from('users')
        .select('*')
        .eq('openid', openid)
        .maybeSingle();

      if (queryError) {
        throw new HttpException(`查询用户失败: ${queryError.message}`, HttpStatus.INTERNAL_SERVER_ERROR);
      }

      let user = existingUser;

      // 如果用户不存在，创建新用户
      if (!user) {
        const { data: newUser, error: createError } = await client
          .from('users')
          .insert({
            openid,
            nickname: `玩家${Date.now().toString().slice(-6)}`,
            avatar: '',
            beans: 1000,
            points: 0, // 积分模式：初始积分为0，赢了才加分
            level: 1,
            experience: 0
          })
          .select()
          .single();

        if (createError) {
          throw new HttpException(`创建用户失败: ${createError.message}`, HttpStatus.INTERNAL_SERVER_ERROR);
        }

        user = newUser;
      }

      // 返回用户信息和token
      return {
        code: 200,
        message: '登录成功',
        data: {
          token: `token_${user.id}_${Date.now()}`,
          userInfo: user
        }
      };
    } catch (error) {
      console.error('登录失败:', error);
      throw new HttpException(
        error.message || '登录失败',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }
}
