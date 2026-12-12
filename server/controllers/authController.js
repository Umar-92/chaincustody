import bcrypt from 'bcryptjs';
import User, { USER_ROLES } from '../models/User.js';
import { signAuthToken } from '../middleware/auth.js';
import { ROLE_CAPABILITIES } from '../utils/stateMachine.js';

const DEMO_USERS = {
  Officer: {
    name: 'Det. Elena Vance',
    badgeNumber: 'OFF-1042',
    email: 'officer@chaincustody.local',
    role: 'Officer',
  },
  LabTech: {
    name: 'Dr. Marcus Chen',
    badgeNumber: 'LAB-2088',
    email: 'labtech@chaincustody.local',
    role: 'LabTech',
  },
  Judge: {
    name: 'Hon. Patricia Sterling',
    badgeNumber: 'JDG-3005',
    email: 'judge@chaincustody.local',
    role: 'Judge',
  },
  Admin: {
    name: 'Alex Rivera',
    badgeNumber: 'ADM-0001',
    email: 'admin@chaincustody.local',
    role: 'Admin',
  },
};

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signAuthToken(user);
    res.locals.auditDocumentId = user._id;

    return res.json({
      token,
      user: user.toJSON(),
      capabilities: ROLE_CAPABILITIES[user.role] || [],
    });
  } catch (err) {
    return next(err);
  }
}

export async function demoLogin(req, res, next) {
  try {
    const { role } = req.body;
    if (!role || !USER_ROLES.includes(role)) {
      return res.status(400).json({
        error: `Invalid role. Choose one of: ${USER_ROLES.join(', ')}.`,
      });
    }

    const profile = DEMO_USERS[role];
    let user = await User.findOne({ email: profile.email });

    if (!user) {
      const passwordHash = await bcrypt.hash('DemoChainCustody!2026', 8);
      user = await User.create({
        ...profile,
        passwordHash,
      });
    }

    const token = signAuthToken(user);
    res.locals.auditDocumentId = user._id;

    return res.json({
      token,
      user: user.toJSON(),
      capabilities: ROLE_CAPABILITIES[user.role] || [],
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res) {
  return res.json({
    user: req.user,
    capabilities: ROLE_CAPABILITIES[req.user.role] || [],
  });
}
