import bcrypt from 'bcryptjs';
import { RegisterRequest } from '../types';
import { UserSchemaModel, IUser } from './User.schema';

export class UserModel {
  static async create(data: RegisterRequest): Promise<IUser> {
    // Check if user already exists
    const existingUser = await UserSchemaModel.findOne({ email: data.email.toLowerCase() });
    if (existingUser) {
      throw new Error('User already exists');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(data.password, 10);

    // Create user
    const user = new UserSchemaModel({
      email: data.email.toLowerCase(),
      password: hashedPassword,
    });

    await user.save();
    return user;
  }

  static async findByEmail(email: string): Promise<IUser | null> {
    return UserSchemaModel.findOne({ email: email.toLowerCase() });
  }

  static async findById(id: string): Promise<IUser | null> {
    return UserSchemaModel.findById(id);
  }

  static async verifyPassword(user: IUser, password: string): Promise<boolean> {
    return bcrypt.compare(password, user.password);
  }

  static async updatePassword(userId: string, newPassword: string): Promise<IUser> {
    const user = await UserSchemaModel.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    await user.save();
    
    return user;
  }

  static async updateEmail(userId: string, newEmail: string): Promise<IUser> {
    // Check if email already exists for another user
    const existingUser = await UserSchemaModel.findOne({ 
      email: newEmail.toLowerCase(),
      _id: { $ne: userId }
    });
    if (existingUser) {
      throw new Error('Email already in use');
    }

    const user = await UserSchemaModel.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    user.email = newEmail.toLowerCase();
    await user.save();
    
    return user;
  }

  static async delete(userId: string): Promise<void> {
    const result = await UserSchemaModel.findByIdAndDelete(userId);
    if (!result) {
      throw new Error('User not found');
    }
  }
}
