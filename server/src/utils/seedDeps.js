import bcrypt from 'bcryptjs';
import * as turf from '@turf/turf';
import { v4 as uuidv4 } from 'uuid';

export function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

export { turf, uuidv4 };
