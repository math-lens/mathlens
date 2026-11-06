import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';

export interface AuthUser {
  userId: number;
  email: string;
}

export function verifyToken(req: NextRequest): AuthUser | null {
  try {
    const authHeader = req.headers.get('authorization');

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as AuthUser;

    return decoded;
  } catch {
    return null;
  }
}

export function unauthorized() {
  return NextResponse.json(
    { message: '인증이 필요합니다.' },
    { status: 401 }
  );
}