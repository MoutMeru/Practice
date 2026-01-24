import { db } from '../database';
import bcrypt from 'bcryptjs';

console.log('Resetting admin user...');

try {
  // Delete existing admin
  db.prepare("DELETE FROM users WHERE username = 'admin'").run();

  // Create new admin
  const salt = bcrypt.genSaltSync(10);
  const hash = bcrypt.hashSync('admin123', salt);

  db.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)')
    .run('admin', hash, 'admin');

  console.log('Admin user reset successfully.');
  console.log('Username: admin');
  console.log('Password: admin123');
} catch (error) {
  console.error('Failed to reset admin:', error);
}
