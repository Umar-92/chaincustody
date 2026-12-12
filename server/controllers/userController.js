import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User, { USER_ROLES } from '../models/User.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';

export async function listUsers(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};
    if (req.query.role && USER_ROLES.includes(req.query.role)) {
      filter.role = req.query.role;
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select('name badgeNumber email role createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    return res.json({
      users,
      pagination: buildPaginationMeta(page, limit, total),
    });
  } catch (err) {
    return next(err);
  }
}

export async function listUserDirectory(_req, res, next) {
  try {
    const users = await User.find({})
      .select('name badgeNumber role')
      .sort({ role: 1, name: 1 })
      .lean();

    return res.json({ users });
  } catch (err) {
    return next(err);
  }
}

export async function createUser(req, res, next) {
  try {
    const { name, badgeNumber, email, password, role } = req.body;
    if (!name || !badgeNumber || !email || !password) {
      return res
        .status(400)
        .json({ error: 'name, badgeNumber, email, and password are required.' });
    }

    if (role && !USER_ROLES.includes(role)) {
      return res.status(400).json({ error: `Role must be one of: ${USER_ROLES.join(', ')}.` });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await User.create({
      name,
      badgeNumber,
      email,
      passwordHash,
      role: role || 'Officer',
    });

    res.locals.auditDocumentId = created._id;
    return res.status(201).json({ user: created.toJSON() });
  } catch (err) {
    return next(err);
  }
}

export async function updateUserRole(req, res, next) {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid user ID format.' });
    }

    if (!role || !USER_ROLES.includes(role)) {
      return res.status(400).json({ error: `Role must be one of: ${USER_ROLES.join(', ')}.` });
    }

    const updated = await User.findByIdAndUpdate(
      id,
      { role },
      { new: true, runValidators: true }
    )
      .select('name badgeNumber email role createdAt')
      .lean();

    if (!updated) {
      return res.status(404).json({ error: 'User not found.' });
    }

    res.locals.auditDocumentId = updated._id;
    return res.json({ user: updated });
  } catch (err) {
    return next(err);
  }
}
