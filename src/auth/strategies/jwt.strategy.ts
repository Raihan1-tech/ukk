// src/auth/strategies/jwt.strategy.ts
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';


@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  /**
   * Dipanggil otomatis jika token valid.
   * Return value menjadi req.user di controller/guard berikutnya.
   */
  async validate(payload: any) {
  return {
    id: payload.sub,
    userId: payload.sub,
    sub: payload.sub,
    email: payload.email,
    role: payload.role,
  };
}
}