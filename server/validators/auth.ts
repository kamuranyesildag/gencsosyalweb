import { z } from "zod";

const optionalReferralCodeSchema = z
  .string()
  .trim()
  .max(24, "Davet kodu çok uzun.")
  .regex(/^[a-zA-Z0-9_-]{4,24}$/, "Geçersiz davet kodu formatı.")
  .optional()
  .nullable()
  .or(z.literal(""));

export const registerSchema = z.object({
  username: z
    .string()
    .min(3, "Kullanıcı adı en az 3 karakter olmalıdır.")
    .max(30, "Kullanıcı adı en fazla 30 karakter olabilir.")
    .regex(/^[a-zA-Z0-9_]+$/, "Kullanıcı adında Türkçe karakter (ç,ğ,ı,ö,ş,ü) ve boşluk kullanılamaz.")
    .toLowerCase(),
  email: z.string().email("Geçerli bir e-posta adresi giriniz.").toLowerCase(),
  password: z.string()
    .min(8, "Şifre en az 8 karakter olmalıdır.")
    .regex(/[a-z]/, "Şifre en az bir küçük harf içermelidir.")
    .regex(/[A-Z]/, "Şifre en az bir büyük harf içermelidir.")
    .regex(/[0-9]/, "Şifre en az bir rakam içermelidir."),
  displayName: z.string().min(2, "Görünen ad en az 2 karakter olmalıdır.").max(50, "Görünen ad en fazla 50 karakter olabilir."),
  birthDate: z.string().optional().nullable().or(z.literal('')),
  referralCode: optionalReferralCodeSchema,
});

export const loginSchema = z.object({
  identifier: z.string().min(1, "Kullanıcı adı veya e-posta gereklidir.").toLowerCase(),
  password: z.string().min(1, "Şifre gereklidir.")
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Geçerli bir e-posta adresi giriniz.").toLowerCase(),
});

export const sendOtpSchema = z.object({
  username: z
    .string()
    .min(3, "Kullanıcı adı en az 3 karakter olmalıdır.")
    .max(30, "Kullanıcı adı en fazla 30 karakter olabilir.")
    .regex(/^[a-zA-Z0-9_]+$/, "Kullanıcı adında Türkçe karakter (ç,ğ,ı,ö,ş,ü) ve boşluk kullanılamaz.")
    .toLowerCase(),
  email: z.string().email("Geçerli bir e-posta adresi giriniz.").toLowerCase(),
  password: z.string()
    .min(8, "Şifre en az 8 karakter olmalıdır.")
    .regex(/[a-z]/, "Şifre en az bir küçük harf içermelidir.")
    .regex(/[A-Z]/, "Şifre en az bir büyük harf içermelidir.")
    .regex(/[0-9]/, "Şifre en az bir rakam içermelidir."),
  displayName: z.string().min(2, "Görünen ad en az 2 karakter olmalıdır.").max(50, "Görünen ad en fazla 50 karakter olabilir."),
  birthDate: z.string().optional().nullable().or(z.literal('')),
  referralCode: optionalReferralCodeSchema,
});

export const verifyRegisterOtpSchema = z.object({
  username: z
    .string()
    .min(3, "Kullanıcı adı en az 3 karakter olmalıdır.")
    .max(30, "Kullanıcı adı en fazla 30 karakter olabilir.")
    .regex(/^[a-zA-Z0-9_]+$/, "Kullanıcı adında Türkçe karakter (ç,ğ,ı,ö,ş,ü) ve boşluk kullanılamaz.")
    .toLowerCase(),
  email: z.string().email("Geçerli bir e-posta adresi giriniz.").toLowerCase(),
  password: z.string()
    .min(8, "Şifre en az 8 karakter olmalıdır.")
    .regex(/[a-z]/, "Şifre en az bir küçük harf içermelidir.")
    .regex(/[A-Z]/, "Şifre en az bir büyük harf içermelidir.")
    .regex(/[0-9]/, "Şifre en az bir rakam içermelidir."),
  displayName: z.string().min(2, "Görünen ad en az 2 karakter olmalıdır.").max(50, "Görünen ad en fazla 50 karakter olabilir."),
  birthDate: z.string().optional().nullable().or(z.literal('')),
  referralCode: optionalReferralCodeSchema,
  otp: z.string().length(6, "Doğrulama kodu 6 haneli olmalıdır.").regex(/^[0-9]{6}$/, "Doğrulama kodu sadece rakamlardan oluşmalıdır.")
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Token gereklidir."),
  userId: z.number({ message: "Kullanıcı ID gereklidir." }),
  newPassword: z.string()
    .min(8, "Şifre en az 8 karakter olmalıdır.")
    .regex(/[a-z]/, "Şifre en az bir küçük harf içermelidir.")
    .regex(/[A-Z]/, "Şifre en az bir büyük harf içermelidir.")
    .regex(/[0-9]/, "Şifre en az bir rakam içermelidir."),
});

export const resendOtpSchema = z.object({
  email: z.string().email("Geçerli bir e-posta adresi giriniz.").toLowerCase(),
  displayName: z.string().optional()
});

export const verifyTwoFactorSchema = z.object({
  token: z.string().min(1, "2FA token gereklidir."),
  code: z.string().trim().min(6, "Doğrulama kodu gereklidir.").optional(),
  recoveryCode: z.string().trim().optional()
}).refine(data => data.code || data.recoveryCode, {
  message: "Doğrulama kodu veya kurtarma kodu gereklidir."
});

export const enableTwoFactorSchema = z.object({
  code: z.string().trim().length(6, "Doğrulama kodu 6 haneli olmalıdır.").regex(/^[0-9]{6}$/, "Doğrulama kodu sadece rakamlardan oluşmalıdır.")
});

export const disableTwoFactorSchema = z.object({
  password: z.string().min(1, "Şifre gereklidir."),
  code: z.string().trim().min(6, "6 haneli doğrulama kodu veya 8 haneli kurtarma kodu gereklidir.").max(24, "Geçersiz doğrulama kodu.")
});


