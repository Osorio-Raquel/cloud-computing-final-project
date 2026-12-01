import * as express from 'express';
import { NextFunction, Request, Response } from 'express';
import * as passport from 'passport';
import { isGoogleOAuthConfigured } from '../middleware/passport';

const router = express.Router();

router.get('/', (req: Request, res: Response, next: NextFunction) => {
  if (!isGoogleOAuthConfigured()) {
    return res.status(503).json({
      error: 'Google OAuth no está configurado en este entorno. Utiliza inicio de sesión con correo y contraseña.'
    });
  }
  return passport.authenticate('google', { scope: ['profile', 'email'] })(req, res, next);
});

router.get('/redirect', (req: Request, res: Response, next: NextFunction) => {
  if (!isGoogleOAuthConfigured()) {
    return res.redirect(`${process.env.APP_URL || 'http://localhost:4200'}/login?error=google_unconfigured`);
  }
  passport.authenticate('google', { session: false }, (err: any, user: any) => {
    if (err || !user) {
      return res.redirect(`${process.env.APP_URL || 'http://localhost:4200'}/login?error=google_failed`);
    }
    const token = user.generateAuthToken();
    const isProd = process.env.NODE_ENV === 'production';
    res.cookie('jwt', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd && process.env.COOKIE_SECURE === 'true',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });
    res.redirect(`${process.env.APP_URL || 'http://localhost:4200'}`);
  })(req, res, next);
});

export default router;
