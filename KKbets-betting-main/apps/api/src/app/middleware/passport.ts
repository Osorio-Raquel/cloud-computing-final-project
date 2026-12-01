import * as passport from 'passport';
import * as passportJWT from 'passport-jwt';
import * as passportGoogle from 'passport-google-oauth20';
import * as randomstring from 'randomstring';
import { Request } from 'express';
import { RoleName, WalletTransactionType } from '@kkbets/api-interfaces';

import { User } from '../models/User';
import { Role } from '../models/Role';
import { Wallet } from '../models/Wallet';
import { WalletTransaction } from '../models/WalletTransaction';

const JWTStrategy = passportJWT.Strategy;
const GoogleStrategy = passportGoogle.Strategy;

const extractToken = (req: Request): string | null => {
  if (req && req.cookies && req.cookies.jwt) {
    return req.cookies.jwt;
  }
  const authHeader = req?.headers?.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
};

passport.use(
  new JWTStrategy(
    {
      jwtFromRequest: extractToken,
      secretOrKey: process.env.JWT_PRIVATE_KEY || 'kkbets_esports_dev_jwt_secret_change_in_prod'
    },
    async (jwtPayload, done) => {
      try {
        if (!jwtPayload || !jwtPayload._id) {
          return done(null, false);
        }
        const userById = await User.findById(jwtPayload._id);
        if (!userById) {
          return done(null, false);
        }
        if (userById.isBanned && (!userById.bannedUntil || userById.bannedUntil > new Date())) {
          return done(null, false);
        }
        return done(null, userById);
      } catch (err) {
        return done(err, false);
      }
    }
  )
);

export const isGoogleOAuthConfigured = (): boolean =>
  Boolean(process.env.GOOGLE_API_CLIENT && process.env.GOOGLE_CLIENT_SECRET);

if (isGoogleOAuthConfigured()) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_API_CLIENT!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        callbackURL: process.env.GOOGLE_CALLBACK_URL || '/api/google/redirect'
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value?.toLowerCase();
          let existingUser = await User.findOne({ $or: [{ googleId: profile.id }, ...(email ? [{ email }] : [])] });

          if (existingUser) {
            existingUser.googleId = profile.id;
            if (profile._json?.picture && !existingUser.avatarUrl) {
              existingUser.avatarUrl = profile._json.picture;
            }
            await existingUser.save();
            return done(null, existingUser);
          }

          let username = (profile.name?.givenName || 'Player').trim();
          if (profile.name?.familyName) {
            username = `${username}${profile.name.familyName.trim()}`;
          }
          username = username.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 18) || 'Summoner';

          while ((await User.countDocuments({ username })) > 0) {
            const hash = randomstring.generate({ length: 4, charset: 'alphanumeric' });
            username = `${username.slice(0, 18)}_${hash}`;
          }

          const userRole = await Role.findOne({ name: RoleName.USER });
          const initialPoints = Number(process.env.INITIAL_VIRTUAL_POINTS || 10000);

          const newUser = await User.create({
            username,
            email: email || `${profile.id}@google.kkbets.local`,
            googleId: profile.id,
            role: userRole?._id,
            roleName: RoleName.USER,
            admin: false,
            points: initialPoints,
            avatarUrl: profile._json?.picture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(username)}`
          });

          const wallet = await Wallet.create({
            user: newUser._id,
            balance: initialPoints,
            currency: 'KKB'
          });

          await WalletTransaction.create({
            wallet: wallet._id,
            user: newUser._id,
            type: WalletTransactionType.INITIAL_GRANT,
            amount: initialPoints,
            balanceBefore: 0,
            balanceAfter: initialPoints,
            referenceType: 'system',
            description: 'Bono de bienvenida por registro con Google (KKB Points)'
          });

          return done(null, newUser);
        } catch (error) {
          return done(error as Error);
        }
      }
    )
  );
}
