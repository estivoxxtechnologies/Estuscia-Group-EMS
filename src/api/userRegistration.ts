
import { apiRequest, ApiError } from './client';

// ============================================================
// REQUEST TYPES
// ============================================================

export interface StartEmployeeRegistrationRequest {
  fullName: string;
  email: string;
  employeeCode: string;
  roleNumber: number;
  designation: string;
  department: string;
  branchId: number | null;
  salaryBase: number;
  avatarUrl: string;
}

export interface VerifyRegistrationOtpRequest {
  pendingRegistrationId: number;
  otp: string;
}

export interface CompleteEmployeeRegistrationRequest {
  pendingRegistrationId: number;
  password: string;
  confirmPassword: string;
}

// ============================================================
// RESPONSE TYPES
// ============================================================

export interface RegistrationOtpResponse {
  pendingRegistrationId: number;
  message: string;
}

export interface RegistrationActionResponse {
  message: string;
}

export interface DuplicatePendingRegistrationResponse {
  code: 'DUPLICATE_PENDING_REGISTRATION';
  message: string;
  pendingRegistrationId: number;
}

// ============================================================
// DUPLICATE REGISTRATION ERROR
// ============================================================

export class DuplicatePendingRegistrationError extends Error {
  pendingRegistrationId: number;

  constructor(
    message: string,
    pendingRegistrationId: number
  ) {
    super(message);
    this.name = 'DuplicatePendingRegistrationError';
    this.pendingRegistrationId = pendingRegistrationId;
  }
}

// ============================================================
// START EMPLOYEE REGISTRATION
// ============================================================

export async function startEmployeeRegistration(
  request: StartEmployeeRegistrationRequest
): Promise<RegistrationOtpResponse> {
  try {
    return await apiRequest<RegistrationOtpResponse>(
      '/User-registration/employee/start',
      {
        method: 'POST',
        body: JSON.stringify(request),
      }
    );
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.code === 'DUPLICATE_PENDING_REGISTRATION'
    ) {
      const pendingRegistrationId =
        Number(error.data?.pendingRegistrationId);

      if (pendingRegistrationId > 0) {
        throw new DuplicatePendingRegistrationError(
          error.message,
          pendingRegistrationId
        );
      }
    }

    throw error;
  }
}

// ============================================================
// VERIFY REGISTRATION OTP
// ============================================================

export async function verifyEmployeeRegistrationOtp(
  request: VerifyRegistrationOtpRequest
): Promise<RegistrationActionResponse> {
  return apiRequest<RegistrationActionResponse>(
    '/User-registration/employee/verify-otp',
    {
      method: 'POST',
      body: JSON.stringify(request),
    }
  );
}

// ============================================================
// COMPLETE EMPLOYEE REGISTRATION
// ============================================================

export async function completeEmployeeRegistration(
  request: CompleteEmployeeRegistrationRequest
): Promise<RegistrationActionResponse> {
  return apiRequest<RegistrationActionResponse>(
    '/User-registration/employee/complete',
    {
      method: 'POST',
      body: JSON.stringify(request),
    }
  );
}

// ============================================================
// RESEND REGISTRATION OTP
// ============================================================

export async function resendEmployeeRegistrationOtp(
  pendingRegistrationId: number
): Promise<RegistrationOtpResponse> {
  return apiRequest<RegistrationOtpResponse>(
    `/User-registration/employee/resend-otp/${pendingRegistrationId}`,
    {
      method: 'POST',
    }
  );
}
