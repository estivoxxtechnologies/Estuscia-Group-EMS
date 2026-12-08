
import { apiRequest } from './client';

export interface EmployeePasswordResetOtpRequest {
    employeeId: number;
}

export interface VerifyEmployeePasswordResetOtpRequest {
    employeeId: number;
    otp: string;
}

export interface CompleteEmployeePasswordResetRequest {
    employeeId: number;
    password: string;
    confirmPassword: string;
}

export interface EmployeePasswordResetResponse {
    message?: string;
}

export const startEmployeePasswordReset = (
    employeeId: number
): Promise<EmployeePasswordResetResponse> =>
    apiRequest<EmployeePasswordResetResponse>(
        '/user-registration/employee/password-reset/start',
        {
            method: 'POST',
            body: JSON.stringify({ employeeId }),
        }
    );

export const verifyEmployeePasswordResetOtp = (
    request: VerifyEmployeePasswordResetOtpRequest
): Promise<EmployeePasswordResetResponse> =>
    apiRequest<EmployeePasswordResetResponse>(
        '/user-registration/employee/password-reset/verify-otp',
        {
            method: 'POST',
            body: JSON.stringify(request),
        }
    );

export const resendEmployeePasswordResetOtp = (
    employeeId: number
): Promise<EmployeePasswordResetResponse> =>
    apiRequest<EmployeePasswordResetResponse>(
        '/user-registration/employee/password-reset/resend-otp',
        {
            method: 'POST',
            body: JSON.stringify({ employeeId }),
        }
    );

export const completeEmployeePasswordReset = (
    request: CompleteEmployeePasswordResetRequest
): Promise<EmployeePasswordResetResponse> =>
    apiRequest<EmployeePasswordResetResponse>(
        '/user-registration/employee/password-reset/complete',
        {
            method: 'POST',
            body: JSON.stringify(request),
        }
    );
