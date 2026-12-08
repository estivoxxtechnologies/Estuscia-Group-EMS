
import { apiRequest } from './client';

const API_ROOT = import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '');

function normalizeAvatarUrl(
    avatarUrl?: string | null
): string {
    if (!avatarUrl) {
        return '';
    }

    if (
        avatarUrl.startsWith('http://') ||
        avatarUrl.startsWith('https://')
    ) {
        return avatarUrl;
    }

    if (avatarUrl.startsWith('/')) {
        return `${API_ROOT}${avatarUrl}`;
    }

    return `${API_ROOT}/${avatarUrl}`;
}

export interface BackendUser {
    id: number;
    tenantId: number;
    tenantName: string;
    branchId: number | null;
    branchName: string | null;
    fullName: string;
    email: string;
    employeeCode: string;
    roleId: number;
    roleName: string;
    designation: string;
    department: string;
    salaryBase: number;
    avatarUrl: string;
    isActive: boolean;
}

export interface CreateUserRequest {
    fullName: string;
    email: string;
    password: string;
    employeeCode: string;
    roleNumber: number;
    designation: string;
    department: string;
    branchId: number | null;
    salaryBase: number;
    avatarUrl: string;
}

export interface UpdateUserRequest {
    fullName: string;
    email: string;
    employeeCode: string;
    roleNumber: number;
    designation: string;
    department: string;
    salaryBase: number;
    branchId: number | null;
    avatarUrl?: string;
    isActive: boolean;
}

export interface CompanyAdmin {
    id: number;
    tenantId: number | null;
    tenantName: string;
    branchId: number | null;
    branchName: string | null;
    fullName: string;
    email: string;
    employeeCode: string;
    roleId: number;
    roleName: string;
    designation: string;
    department: string;
    salaryBase: number;
    avatarUrl: string;
    isActive: boolean;
}

export interface CreateCompanyAdminRequest {
    fullName: string;
    email: string;
    password: string;
    employeeCode: string;
    designation: string;
    department: string;
    salaryBase: number;
    avatarUrl?: string;
}

/* =========================================================
   COMPANY ADMIN REGISTRATION - OTP WORKFLOW
========================================================= */

export interface StartCompanyAdminRegistrationRequest {
    fullName: string;
    email: string;
    employeeCode: string;
    designation: string;
    department: string;
    salaryBase: number;
    avatarUrl?: string;
}

export interface RegistrationOtpResponse {
    pendingRegistrationId: number;
    message: string;
}

export interface CompleteCompanyAdminRegistrationRequest {
    password: string;
    confirmPassword: string;
}

/**
 * Step 1:
 * Super Admin submits Company Admin details.
 * Backend creates a pending registration and emails an OTP.
 */
export const startCompanyAdminRegistration = async (
    tenantId: number,
    data: StartCompanyAdminRegistrationRequest
): Promise<RegistrationOtpResponse> => {
    return apiRequest<RegistrationOtpResponse>(
        '/user-registration/company-admin/start',
        {
            method: 'POST',
            body: JSON.stringify({
                tenantId,
                ...data,
            }),
        }
    );
};

/**
 * Step 2:
 * Super Admin verifies the OTP sent to the new Company Admin.
 */
export const verifyCompanyAdminRegistrationOtp = async (
    pendingRegistrationId: number,
    otp: string
): Promise<{ message: string }> => {
    return apiRequest<{ message: string }>(
        '/user-registration/company-admin/verify-otp',
        {
            method: 'POST',
            body: JSON.stringify({
                pendingRegistrationId,
                otp,
            }),
        }
    );
};

/**
 * Resend OTP for a pending Company Admin registration.
 */
export const resendCompanyAdminRegistrationOtp = async (
    pendingRegistrationId: number
): Promise<RegistrationOtpResponse> => {
    return apiRequest<RegistrationOtpResponse>(
        `/user-registration/company-admin/resend-otp/${pendingRegistrationId}`,
        {
            method: 'POST',
        }
    );
};

/**
 * Step 3:
 * Super Admin sets the initial password after OTP verification.
 * Backend creates the Company Admin account.
 */
export const completeCompanyAdminRegistration = async (
    pendingRegistrationId: number,
    data: CompleteCompanyAdminRegistrationRequest
): Promise<CompanyAdmin> => {
    return apiRequest<CompanyAdmin>(
        `/user-registration/company-admin/complete/${pendingRegistrationId}`,
        {
            method: 'POST',
            body: JSON.stringify(data),
        }
    );
};

/* =========================================================
   COMPANY ADMIN MANAGEMENT
========================================================= */

export const getCompanyAdmins = async (
    tenantId: number
): Promise<CompanyAdmin[]> => {
    return apiRequest<CompanyAdmin[]>(
        `/Users/company-admins/${tenantId}`,
        {
            method: 'GET',
        }
    );
};

/* =========================================================
   GENERAL USER MANAGEMENT
========================================================= */

export async function getUsers(): Promise<BackendUser[]> {
    const users = await apiRequest<BackendUser[]>('/Users', {
        method: 'GET',
    });

    return users.map((user) => ({
        ...user,
        avatarUrl: normalizeAvatarUrl(user.avatarUrl),
    }));
}

export async function createUser(
    request: CreateUserRequest
): Promise<{ id: number; message: string }> {
    return apiRequest<{ id: number; message: string }>('/Users', {
        method: 'POST',
        body: JSON.stringify(request),
    });
}

export async function updateUser(
    id: number,
    request: UpdateUserRequest
): Promise<BackendUser> {
    const user = await apiRequest<BackendUser>(`/Users/${id}`, {
        method: 'PUT',
        body: JSON.stringify(request),
    });

    return {
        ...user,
        avatarUrl: normalizeAvatarUrl(user.avatarUrl),
    };
}
