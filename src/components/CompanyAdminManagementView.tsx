import React, {
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  ArrowLeft,
  Banknote,
  Building2,
  BriefcaseBusiness,
  CheckCircle2,
  Eye,
  Globe,
  Hash,
  Loader2,
  LockKeyhole,
  Mail,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  X,
  AlertCircle,
} from 'lucide-react';

import { useApp } from '../context/AppContext';

import {
  getTenants,
  BackendTenant,
} from '../api/tenants';

import {
  getCompanyAdmins,
  CompanyAdmin,
  startCompanyAdminRegistration,
  verifyCompanyAdminRegistrationOtp,
  resendCompanyAdminRegistrationOtp,
  completeCompanyAdminRegistration,
} from '../api/users';


// ============================================================
// FORM
// ============================================================

type CompanyAdminRegistrationForm = {
  fullName: string;
  email: string;
  employeeCode: string;
  designation: string;
  department: string;
  salaryBase: number;
  avatarUrl?: string;
};

interface CompanyAdminRegistrationOtpResponse {
  pendingRegistrationId: number;
  message?: string;
}

const emptyForm: CompanyAdminRegistrationForm = {
  fullName: '',
  email: '',
  employeeCode: '',
  designation: '',
  department: '',
  salaryBase: 0,
  avatarUrl: '',
};


// ============================================================
// COMPONENT
// ============================================================

export const CompanyAdminManagementView: React.FC = () => {
  const { currentUser } = useApp();

  // ==========================================================
  // SECURITY
  // ==========================================================

  const isSuperAdmin =
    currentUser?.roleName
      ?.trim()
      .toLowerCase() === 'super_admin';


  // ==========================================================
  // TENANTS
  // ==========================================================

  const [tenants, setTenants] =
    useState<BackendTenant[]>([]);

  const [isLoadingTenants, setIsLoadingTenants] =
    useState(false);

  const [tenantError, setTenantError] =
    useState<string | null>(null);

  const [tenantSearch, setTenantSearch] =
    useState('');


  // ==========================================================
  // SELECTED TENANT
  // ==========================================================

  const [selectedTenant, setSelectedTenant] =
    useState<BackendTenant | null>(null);


  // ==========================================================
  // ADMINS FOR SELECTED TENANT ONLY
  // ==========================================================

  const [admins, setAdmins] =
    useState<CompanyAdmin[]>([]);

  const [isLoadingAdmins, setIsLoadingAdmins] =
    useState(false);

  const [adminError, setAdminError] =
    useState<string | null>(null);


  // ==========================================================
  // ADD MODAL
  // ==========================================================

  const [showAddModal, setShowAddModal] =
    useState(false);

  const [formData, setFormData] =
    useState<CompanyAdminRegistrationForm>({
      ...emptyForm,
    });

  const [registrationStep, setRegistrationStep] =
    useState<'details' | 'otp' | 'password'>('details');

  const [pendingRegistrationId, setPendingRegistrationId] =
    useState<number | null>(null);

  const [otp, setOtp] = useState('');
  const [initialPassword, setInitialPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] =
    useState(false);

  const [formError, setFormError] =
    useState('');

  const [successMessage, setSuccessMessage] =
    useState('');


  // ==========================================================
  // DETAILS MODAL
  // ==========================================================

  const [selectedAdmin, setSelectedAdmin] =
    useState<CompanyAdmin | null>(null);

  const [showDetailsModal, setShowDetailsModal] =
    useState(false);


  // ==========================================================
  // LOAD TENANTS
  //
  // IMPORTANT:
  // This ONLY loads tenants.
  //
  // It DOES NOT load company admins.
  // ==========================================================

  useEffect(() => {
    if (!isSuperAdmin) {
      return;
    }

    let cancelled = false;

    const loadTenants = async () => {
      try {
        setIsLoadingTenants(true);
        setTenantError(null);

        const data = await getTenants();

        if (!cancelled) {
          setTenants(
            Array.isArray(data)
              ? data
              : []
          );
        }
      } catch (error) {
        console.error(
          'Failed to load tenants:',
          error
        );

        if (!cancelled) {
          setTenantError(
            error instanceof Error
              ? error.message
              : 'Failed to load tenants.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingTenants(false);
        }
      }
    };

    loadTenants();

    return () => {
      cancelled = true;
    };
  }, [isSuperAdmin]);


  // ==========================================================
  // FILTER TENANTS
  // ==========================================================

  const filteredTenants = useMemo(() => {
    const search =
      tenantSearch
        .trim()
        .toLowerCase();

    if (!search) {
      return tenants;
    }

    return tenants.filter(
      (tenant) => {
        const values = [
          tenant.name,
          tenant.code,
          tenant.domain,
          tenant.plan,
        ];

        return values
          .filter(
            (
              value
            ): value is string =>
              Boolean(value)
          )
          .some(
            (value) =>
              value
                .toLowerCase()
                .includes(search)
          );
      }
    );
  }, [
    tenants,
    tenantSearch,
  ]);


  // ==========================================================
  // LOAD ADMINS FOR SELECTED TENANT
  //
  // THIS API IS CALLED ONLY AFTER A TENANT IS CLICKED.
  // ==========================================================

  useEffect(() => {
    if (!selectedTenant) {
      setAdmins([]);
      setAdminError(null);
      return;
    }

    let cancelled = false;

    const loadAdmins = async () => {
      try {
        setIsLoadingAdmins(true);
        setAdminError(null);

        const data =
          await getCompanyAdmins(
            selectedTenant.id
          );

        if (!cancelled) {
          setAdmins(
            Array.isArray(data)
              ? data
              : []
          );
        }
      } catch (error) {
        console.error(
          `Failed to load Company Admins for tenant ${selectedTenant.id}:`,
          error
        );

        if (!cancelled) {
          setAdmins([]);

          setAdminError(
            error instanceof Error
              ? error.message
              : 'Failed to load Company Admins.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingAdmins(false);
        }
      }
    };

    loadAdmins();

    return () => {
      cancelled = true;
    };
  }, [selectedTenant]);


  // ==========================================================
  // OPEN TENANT
  // ==========================================================

  const openTenant = (
    tenant: BackendTenant
  ) => {
    setSelectedTenant(tenant);
    setAdmins([]);
    setAdminError(null);
  };


  // ==========================================================
  // BACK TO TENANTS
  // ==========================================================

  const backToTenants = () => {
    setSelectedTenant(null);
    setAdmins([]);
    setAdminError(null);
    setShowAddModal(false);
    setSelectedAdmin(null);
    setShowDetailsModal(false);
  };


  // ==========================================================
  // OPEN ADD MODAL
  // ==========================================================

  const openAddModal = () => {
    if (!selectedTenant) {
      return;
    }

    setFormData({
      ...emptyForm,
    });

    setFormError('');
    setSuccessMessage('');
    setRegistrationStep('details');
    setPendingRegistrationId(null);
    setOtp('');
    setInitialPassword('');
    setConfirmPassword('');

    setShowAddModal(true);
  };


  // ==========================================================
  // CLOSE ADD MODAL
  // ==========================================================

  const closeAddModal = () => {
    if (submitting) {
      return;
    }

    setShowAddModal(false);

    setFormData({
      ...emptyForm,
    });

    setFormError('');
    setSuccessMessage('');
    setRegistrationStep('details');
    setPendingRegistrationId(null);
    setOtp('');
    setInitialPassword('');
    setConfirmPassword('');
  };


  // ==========================================================
  // FORM CHANGE
  // ==========================================================

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const {
      name,
      value,
    } = event.target;

    setFormData(
      (previous) => ({
        ...previous,

        [name]:
          name === 'salaryBase'
            ? Number(value)
            : value,
      })
    );

    if (formError) {
      setFormError('');
    }
  };


  // ==========================================================
  // VALIDATE COMPANY ADMIN DETAILS
  // ==========================================================

  const validateForm = (): string | null => {
    if (!formData.fullName.trim()) return 'Full name is required.';
    if (!formData.email.trim()) return 'Email is required.';
    if (!/^\S+@\S+\.\S+$/.test(formData.email.trim())) return 'Enter a valid email address.';
    if (!formData.employeeCode.trim()) return 'Employee code is required.';
    if (!formData.designation.trim()) return 'Designation is required.';
    if (!formData.department.trim()) return 'Department is required.';
    if (Number.isNaN(formData.salaryBase) || formData.salaryBase < 0) {
      return 'Salary must be a valid non-negative amount.';
    }
    return null;
  };


  // ==========================================================
  // STEP 1: START COMPANY ADMIN REGISTRATION AND SEND OTP
  // ==========================================================

  const handleStartRegistration = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!selectedTenant) {
      setFormError('No tenant has been selected.');
      return;
    }

    const validationError = validateForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setSubmitting(true);
    setFormError('');
    setSuccessMessage('');

    try {
      const response = await startCompanyAdminRegistration(
        selectedTenant.id,
        {
          fullName: formData.fullName.trim(),
          email: formData.email.trim(),
          employeeCode: formData.employeeCode.trim(),
          designation: formData.designation.trim(),
          department: formData.department.trim(),
          salaryBase: Number(formData.salaryBase),
          avatarUrl: formData.avatarUrl?.trim() || '',
        }
      ) as CompanyAdminRegistrationOtpResponse;

      if (!response?.pendingRegistrationId) {
        throw new Error('The server did not return a pending registration ID.');
      }

      setPendingRegistrationId(response.pendingRegistrationId);
      setRegistrationStep('otp');
      setSuccessMessage(
        response.message || `An OTP has been sent to ${formData.email.trim()}.`
      );
    } catch (error: any) {
      console.error('Failed to start Company Admin registration:', error);
      const responseData = error?.response?.data;
      const responseMessage = responseData?.message || responseData?.title ||
        (typeof responseData === 'string' ? responseData : null);
      setFormError(
        typeof responseMessage === 'string'
          ? responseMessage
          : error?.message || 'Failed to send the verification OTP.'
      );
    } finally {
      setSubmitting(false);
    }
  };


  // ==========================================================
  // STEP 2: VERIFY OTP
  // ==========================================================

  const handleVerifyOtp = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!pendingRegistrationId) {
      setFormError('Registration session is missing. Please start again.');
      return;
    }

    if (!/^\d{6}$/.test(otp.trim())) {
      setFormError('Enter the 6-digit OTP sent to the Company Admin email.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    setSuccessMessage('');

    try {
      await verifyCompanyAdminRegistrationOtp(
        pendingRegistrationId,
        otp.trim()
      );
      setRegistrationStep('password');
      setSuccessMessage('Email verified. Set the initial password to create the account.');
    } catch (error: any) {
      console.error('Company Admin OTP verification failed:', error);
      const responseData = error?.response?.data;
      const responseMessage = responseData?.message || responseData?.title ||
        (typeof responseData === 'string' ? responseData : null);
      setFormError(
        typeof responseMessage === 'string'
          ? responseMessage
          : error?.message || 'OTP verification failed.'
      );
    } finally {
      setSubmitting(false);
    }
  };


  // ==========================================================
  // RESEND OTP
  // ==========================================================

  const handleResendOtp = async () => {
    if (!pendingRegistrationId) {
      setFormError('Registration session is missing. Please start again.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    setSuccessMessage('');

    try {
      const response = await resendCompanyAdminRegistrationOtp(
        pendingRegistrationId
      ) as Partial<CompanyAdminRegistrationOtpResponse>;
      setOtp('');
      setSuccessMessage(response?.message || 'A new verification OTP has been sent.');
    } catch (error: any) {
      console.error('Failed to resend Company Admin OTP:', error);
      const responseData = error?.response?.data;
      const responseMessage = responseData?.message || responseData?.title ||
        (typeof responseData === 'string' ? responseData : null);
      setFormError(
        typeof responseMessage === 'string'
          ? responseMessage
          : error?.message || 'Failed to resend OTP. Please try again later.'
      );
    } finally {
      setSubmitting(false);
    }
  };


  // ==========================================================
  // STEP 3: SET PASSWORD AND COMPLETE REGISTRATION
  // ==========================================================

  const handleCompleteRegistration = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!pendingRegistrationId) {
      setFormError('Registration session is missing. Please start again.');
      return;
    }

    if (initialPassword.length < 6) {
      setFormError('Password must contain at least 6 characters.');
      return;
    }

    if (initialPassword !== confirmPassword) {
      setFormError('Password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    setSuccessMessage('');

    try {
      const createdAdmin = await completeCompanyAdminRegistration(
        pendingRegistrationId,
        {
          password: initialPassword,
          confirmPassword,
        }
      );

      setAdmins((previous) => [...previous, createdAdmin]);

      setTenants((previous) => previous.map((tenant) =>
        tenant.id === selectedTenant?.id
          ? { ...tenant, companyAdminCount: (tenant.companyAdminCount ?? 0) + 1 }
          : tenant
      ));

      setSelectedTenant((previous) => previous
        ? { ...previous, companyAdminCount: (previous.companyAdminCount ?? 0) + 1 }
        : previous
      );

      setSuccessMessage('Company Admin created successfully.');
      window.setTimeout(() => {
        setShowAddModal(false);
        setFormData({ ...emptyForm });
        setRegistrationStep('details');
        setPendingRegistrationId(null);
        setOtp('');
        setInitialPassword('');
        setConfirmPassword('');
        setSuccessMessage('');
      }, 900);
    } catch (error: any) {
      console.error('Failed to complete Company Admin registration:', error);
      const responseData = error?.response?.data;
      const responseMessage = responseData?.message || responseData?.title ||
        (typeof responseData === 'string' ? responseData : null);
      setFormError(
        typeof responseMessage === 'string'
          ? responseMessage
          : error?.message || 'Failed to create Company Admin.'
      );
    } finally {
      setSubmitting(false);
    }
  };


  // ==========================================================
  // VIEW DETAILS
  // ==========================================================

  const openDetails = (
    admin: CompanyAdmin
  ) => {
    setSelectedAdmin(admin);
    setShowDetailsModal(true);
  };


  // ==========================================================
  // CLOSE DETAILS
  // ==========================================================

  const closeDetails = () => {
    setShowDetailsModal(false);
    setSelectedAdmin(null);
  };


  // ==========================================================
  // ACCESS DENIED
  // ==========================================================

  if (!isSuperAdmin) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6">
        <div className="flex items-center gap-3 text-red-300">
          <AlertCircle size={20} />

          <div>
            <h2 className="font-semibold">
              Access Denied
            </h2>

            <p className="mt-1 text-sm text-red-200/80">
              Only Super Admin can manage
              Company Administrators.
            </p>
          </div>
        </div>
      </div>
    );
  }


  // ==========================================================
  // LOADING TENANTS
  // ==========================================================

  if (
    isLoadingTenants &&
    tenants.length === 0
  ) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <Loader2
            size={32}
            className="animate-spin text-[#A78BFA]"
          />

          <p className="text-sm">
            Loading tenants...
          </p>
        </div>
      </div>
    );
  }


  // ==========================================================
  // TENANT DETAIL PAGE
  // ==========================================================

  if (selectedTenant) {
    return (
      <div className="space-y-6">

        {/* HEADER */}

        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">

          <div className="flex items-center gap-3">

            <button
              type="button"
              onClick={backToTenants}
              className="
                inline-flex
                items-center
                justify-center
                rounded-xl
                border border-[#2d2770]
                bg-[#09071e]
                p-2.5
                text-slate-300
                transition
                hover:border-[#6C4AFF]
                hover:bg-[#0e0b2e]
                hover:text-white
              "
            >
              <ArrowLeft size={18} />
            </button>

            <div
              className="
                flex h-11 w-11
                items-center
                justify-center
                rounded-xl
                border border-[#2d2770]
                bg-[#0e0b2e]
              "
            >
              <Building2
                size={22}
                className="text-[#A78BFA]"
              />
            </div>

            <div>
              <h1 className="text-xl font-semibold text-white">
                {selectedTenant.name}
              </h1>

              <p className="mt-1 text-sm text-slate-400">
                Company Administrators
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="
              inline-flex
              items-center
              justify-center
              gap-2
              rounded-xl
              bg-[#5C3FE0]
              px-4 py-2.5
              text-sm font-semibold
              text-white
              shadow-lg
              shadow-[#5C3FE0]/20
              transition
              hover:bg-[#6d51ec]
            "
          >
            <UserPlus size={16} />

            Add Company Admin
          </button>
        </div>


        {/* TENANT SUMMARY */}

        <div
          className="
            grid grid-cols-1
            gap-4
            sm:grid-cols-2
            lg:grid-cols-4
          "
        >

          <div
            className="
              rounded-2xl
              border border-[#2d2770]
              bg-[#09071e]
              p-5
            "
          >
            <p className="text-[10px] uppercase tracking-wider text-slate-600">
              Tenant
            </p>

            <p className="mt-2 truncate text-sm font-semibold text-white">
              {selectedTenant.name}
            </p>

            <p className="mt-1 font-mono text-[10px] text-slate-500">
              {selectedTenant.code}
            </p>
          </div>


          <div
            className="
              rounded-2xl
              border border-[#2d2770]
              bg-[#09071e]
              p-5
            "
          >
            <p className="text-[10px] uppercase tracking-wider text-slate-600">
              Company Admins
            </p>

            <div className="mt-2 flex items-center gap-2">
              <Users
                size={18}
                className="text-[#A78BFA]"
              />

              <p className="text-xl font-bold text-white">
                {admins.length}
              </p>
            </div>
          </div>


          <div
            className="
              rounded-2xl
              border border-[#2d2770]
              bg-[#09071e]
              p-5
            "
          >
            <p className="text-[10px] uppercase tracking-wider text-slate-600">
              Domain
            </p>

            <p className="mt-2 truncate text-sm text-slate-300">
              {selectedTenant.domain ||
                '—'}
            </p>
          </div>


          <div
            className="
              rounded-2xl
              border border-[#2d2770]
              bg-[#09071e]
              p-5
            "
          >
            <p className="text-[10px] uppercase tracking-wider text-slate-600">
              Status
            </p>

            <p
              className={`mt-2 text-sm font-medium ${
                selectedTenant.isActive
                  ? 'text-emerald-300'
                  : 'text-red-300'
              }`}
            >
              {selectedTenant.isActive
                ? 'Active'
                : 'Inactive'}
            </p>
          </div>
        </div>


        {/* ERROR */}

        {adminError && (
          <div
            className="
              flex items-center gap-3
              rounded-xl
              border border-red-500/30
              bg-red-500/10
              p-4
              text-sm text-red-300
            "
          >
            <AlertCircle size={18} />

            <span className="flex-1">
              {adminError}
            </span>

            <button
              type="button"
              onClick={() => {
                setSelectedTenant(
                  (previous) =>
                    previous
                      ? {
                          ...previous,
                        }
                      : null
                );
              }}
              className="
                rounded-lg
                border border-red-400/30
                px-3 py-1.5
                text-xs
                hover:bg-red-500/10
              "
            >
              Retry
            </button>
          </div>
        )}


        {/* ADMIN LIST */}

        <div
          className="
            rounded-2xl
            border border-[#2d2770]
            bg-[#09071e]
            p-5
          "
        >

          <div className="mb-5 flex items-center justify-between">

            <div>
              <h2 className="text-sm font-semibold text-white">
                Company Administrators
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Tenant-level administrators with
                access to all branches.
              </p>
            </div>

            {isLoadingAdmins && (
              <Loader2
                size={18}
                className="animate-spin text-[#A78BFA]"
              />
            )}
          </div>


          {isLoadingAdmins ? (
            <div
              className="
                flex
                items-center
                justify-center
                rounded-xl
                border border-[#231e54]
                bg-[#0e0b2e]
                py-14
              "
            >
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2
                  size={16}
                  className="animate-spin"
                />

                Loading Company Administrators...
              </div>
            </div>
          ) : admins.length === 0 ? (
            <div
              className="
                rounded-xl
                border border-dashed
                border-[#2d2770]
                bg-[#0e0b2e]
                px-5 py-14
                text-center
              "
            >
              <ShieldCheck
                size={38}
                className="mx-auto mb-4 text-slate-600"
              />

              <h3 className="text-sm font-semibold text-white">
                No Company Admins
              </h3>

              <p className="mt-2 text-xs text-slate-500">
                This tenant does not have a
                Company Administrator yet.
              </p>

              <button
                type="button"
                onClick={openAddModal}
                className="
                  mt-5
                  inline-flex
                  items-center
                  gap-2
                  rounded-xl
                  bg-[#5C3FE0]
                  px-4 py-2.5
                  text-xs font-semibold
                  text-white
                  hover:bg-[#6d51ec]
                "
              >
                <UserPlus size={15} />

                Add Company Admin
              </button>
            </div>
          ) : (
            <div className="space-y-3">

              {admins.map(
                (admin) => (
                  <div
                    key={admin.id}
                    className="
                      rounded-xl
                      border border-[#231e54]
                      bg-[#0e0b2e]
                      p-4
                      transition
                      hover:border-[#3b3280]
                    "
                  >

                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">

                      <div className="flex min-w-0 items-start gap-3">

                        <div
                          className="
                            flex h-11 w-11
                            shrink-0
                            items-center
                            justify-center
                            rounded-full
                            bg-[#5C3FE0]/20
                            text-sm
                            font-semibold
                            text-[#A78BFA]
                          "
                        >
                          {admin.fullName
                            ?.charAt(0)
                            ?.toUpperCase() ||
                            'A'}
                        </div>

                        <div className="min-w-0">

                          <div className="flex flex-wrap items-center gap-2">

                            <h3 className="truncate text-sm font-semibold text-white">
                              {admin.fullName}
                            </h3>

                            <span
                              className="
                                rounded-md
                                border
                                border-[#3b3280]
                                bg-[#17123d]
                                px-2 py-0.5
                                text-[9px]
                                font-medium
                                text-[#A78BFA]
                              "
                            >
                              Company Admin
                            </span>
                          </div>

                          <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-slate-500">
                            <Mail size={12} />

                            {admin.email}
                          </p>
                        </div>
                      </div>


                      <button
                        type="button"
                        onClick={() =>
                          openDetails(admin)
                        }
                        className="
                          inline-flex
                          shrink-0
                          items-center
                          justify-center
                          gap-2
                          rounded-lg
                          border
                          border-[#2d2770]
                          px-3 py-2
                          text-xs
                          font-medium
                          text-slate-300
                          transition
                          hover:border-[#6C4AFF]
                          hover:bg-[#5C3FE0]/10
                          hover:text-white
                        "
                      >
                        <Eye size={14} />

                        View Details
                      </button>
                    </div>


                    <div
                      className="
                        mt-4
                        grid
                        grid-cols-1
                        gap-3
                        sm:grid-cols-3
                      "
                    >

                      <div>
                        <p className="text-[9px] uppercase tracking-wider text-slate-600">
                          Employee Code
                        </p>

                        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-300">
                          <Hash
                            size={12}
                            className="text-slate-600"
                          />

                          {admin.employeeCode ||
                            '—'}
                        </p>
                      </div>


                      <div>
                        <p className="text-[9px] uppercase tracking-wider text-slate-600">
                          Designation
                        </p>

                        <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-slate-300">
                          <BriefcaseBusiness
                            size={12}
                            className="text-slate-600"
                          />

                          {admin.designation ||
                            '—'}
                        </p>
                      </div>


                      <div>
                        <p className="text-[9px] uppercase tracking-wider text-slate-600">
                          Status
                        </p>

                        <p
                          className={`mt-1 text-xs ${
                            admin.isActive
                              ? 'text-emerald-300'
                              : 'text-red-300'
                          }`}
                        >
                          {admin.isActive
                            ? 'Active'
                            : 'Inactive'}
                        </p>
                      </div>

                    </div>
                  </div>
                )
              )}

            </div>
          )}

        </div>


        {/* ADD MODAL */}

        {showAddModal && (
          <AddCompanyAdminModal
            tenant={selectedTenant}
            formData={formData}
            step={registrationStep}
            otp={otp}
            initialPassword={initialPassword}
            confirmPassword={confirmPassword}
            submitting={submitting}
            formError={formError}
            successMessage={successMessage}
            onChange={handleChange}
            onOtpChange={setOtp}
            onPasswordChange={setInitialPassword}
            onConfirmPasswordChange={setConfirmPassword}
            onStart={handleStartRegistration}
            onVerify={handleVerifyOtp}
            onResend={handleResendOtp}
            onComplete={handleCompleteRegistration}
            onClose={closeAddModal}
          />
        )}


        {/* DETAILS MODAL */}

        {showDetailsModal &&
          selectedAdmin && (
            <CompanyAdminDetailsModal
              admin={selectedAdmin}
              tenant={selectedTenant}
              onClose={closeDetails}
            />
          )}

      </div>
    );
  }


  // ==========================================================
  // TENANT LIST PAGE
  // ==========================================================

  return (
    <div className="space-y-6">

      {/* HEADER */}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">

        <div className="flex items-center gap-3">

          <div
            className="
              flex h-11 w-11
              items-center
              justify-center
              rounded-xl
              border border-[#2d2770]
              bg-[#0e0b2e]
            "
          >
            <ShieldCheck
              size={23}
              className="text-[#A78BFA]"
            />
          </div>

          <div>
            <h1 className="text-xl font-semibold text-white">
              Company Admin Management
            </h1>

            <p className="mt-1 text-sm text-slate-400">
              Select a tenant to manage its
              Company Administrators
            </p>
          </div>
        </div>


        <div
          className="
            inline-flex
            items-center
            gap-2
            self-start
            rounded-xl
            border border-[#2d2770]
            bg-[#09071e]
            px-4 py-2.5
          "
        >
          <Building2
            size={16}
            className="text-[#A78BFA]"
          />

          <span className="text-sm text-slate-300">
            {tenants.length} Tenant
            {tenants.length === 1
              ? ''
              : 's'}
          </span>
        </div>
      </div>


      {/* SEARCH */}

      <div
        className="
          rounded-2xl
          border border-[#2d2770]
          bg-[#09071e]
          p-4
        "
      >
        <div className="relative">

          <Search
            size={18}
            className="
              absolute left-4 top-1/2
              -translate-y-1/2
              text-slate-500
            "
          />

          <input
            type="text"
            value={tenantSearch}
            onChange={(event) =>
              setTenantSearch(
                event.target.value
              )
            }
            placeholder="Search tenants by name, code or domain..."
            className="
              w-full
              rounded-xl
              border border-[#2d2770]
              bg-[#0e0b2e]
              py-3 pl-11 pr-4
              text-sm text-white
              outline-none
              placeholder:text-slate-500
              focus:border-[#6C4AFF]
            "
          />
        </div>

        <div className="mt-3 flex items-center justify-between">

          <p className="text-xs text-slate-500">
            Showing{' '}
            {filteredTenants.length}{' '}
            of {tenants.length}{' '}
            tenants
          </p>

          {tenantSearch && (
            <button
              type="button"
              onClick={() =>
                setTenantSearch('')
              }
              className="
                text-xs
                text-[#A78BFA]
                hover:text-white
              "
            >
              Clear search
            </button>
          )}

        </div>
      </div>


      {/* TENANT ERROR */}

      {tenantError && (
        <div
          className="
            flex items-center gap-3
            rounded-xl
            border border-red-500/30
            bg-red-500/10
            p-4
            text-sm text-red-300
          "
        >
          <AlertCircle size={18} />

          <span className="flex-1">
            {tenantError}
          </span>

          <button
            type="button"
            onClick={() =>
              window.location.reload()
            }
            className="
              rounded-lg
              border border-red-400/30
              px-3 py-1.5
              text-xs
              hover:bg-red-500/10
            "
          >
            Retry
          </button>
        </div>
      )}


      {/* NO TENANTS */}

      {!isLoadingTenants &&
        filteredTenants.length === 0 && (
          <div
            className="
              rounded-2xl
              border border-[#2d2770]
              bg-[#09071e]
              px-6 py-16
              text-center
            "
          >
            <Building2
              size={42}
              className="mx-auto mb-4 text-slate-600"
            />

            <h3 className="text-sm font-semibold text-white">
              {tenantSearch
                ? 'No tenants found'
                : 'No tenants available'}
            </h3>

            <p className="mt-2 text-xs text-slate-500">
              {tenantSearch
                ? 'Try another tenant name, code or domain.'
                : 'Create a tenant first before adding Company Administrators.'}
            </p>
          </div>
        )}


      {/* TENANT CARDS */}

      {filteredTenants.length > 0 && (
        <div
          className="
            grid
            grid-cols-1
            gap-5
            xl:grid-cols-2
          "
        >

          {filteredTenants.map(
            (tenant) => (
              <div
                key={tenant.id}
                className="
                  overflow-hidden
                  rounded-2xl
                  border border-[#2d2770]
                  bg-[#09071e]
                  shadow-xl
                "
              >

                {/* CARD */}

                <div className="p-5">

                  <div className="flex items-start gap-4">

                    <div
                      className="
                        flex h-12 w-12
                        shrink-0
                        items-center
                        justify-center
                        rounded-xl
                        border border-[#3b3280]
                        bg-[#17123d]
                      "
                    >
                      <Building2
                        size={23}
                        className="text-[#A78BFA]"
                      />
                    </div>


                    <div className="min-w-0 flex-1">

                      <div className="flex items-start justify-between gap-3">

                        <div className="min-w-0">

                          <h2 className="truncate text-base font-semibold text-white">
                            {tenant.name}
                          </h2>

                          <div className="mt-2 flex flex-wrap gap-2">

                            <span
                              className="
                                rounded-md
                                border border-[#2d2770]
                                bg-[#0e0b2e]
                                px-2 py-1
                                font-mono
                                text-[10px]
                                text-slate-400
                              "
                            >
                              {tenant.code}
                            </span>

                            {tenant.plan && (
                              <span
                                className="
                                  rounded-md
                                  border border-[#2d2770]
                                  bg-[#0e0b2e]
                                  px-2 py-1
                                  text-[10px]
                                  text-slate-400
                                "
                              >
                                {tenant.plan}
                              </span>
                            )}

                            <span
                              className={`rounded-md border px-2 py-1 text-[10px] ${
                                tenant.isActive
                                  ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300'
                                  : 'border-red-500/20 bg-red-500/10 text-red-300'
                              }`}
                            >
                              {tenant.isActive
                                ? 'Active'
                                : 'Inactive'}
                            </span>

                          </div>
                        </div>

                      </div>


                      {tenant.domain && (
                        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                          <Globe size={13} />

                          <span className="truncate">
                            {tenant.domain}
                          </span>
                        </div>
                      )}

                    </div>

                  </div>


                  {/* ADMIN COUNT */}

                  <div
                    className="
                      mt-5
                      rounded-xl
                      border border-[#231e54]
                      bg-[#0e0b2e]
                      p-4
                    "
                  >

                    <div className="flex items-center justify-between">

                      <div className="flex items-center gap-3">

                        <div
                          className="
                            flex h-10 w-10
                            items-center
                            justify-center
                            rounded-lg
                            bg-[#5C3FE0]/20
                          "
                        >
                          <Users
                            size={18}
                            className="text-[#A78BFA]"
                          />
                        </div>

                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-slate-600">
                            Company Admins
                          </p>

                          <p className="mt-0.5 text-lg font-bold text-white">
                            {tenant.companyAdminCount ??
                              0}
                          </p>
                        </div>

                      </div>


                      <div className="text-right">

                        <p className="text-[10px] text-slate-600">
                          Access Level
                        </p>

                        <p className="mt-1 text-xs font-medium text-[#A78BFA]">
                          Tenant Level
                        </p>

                      </div>

                    </div>

                  </div>


                  {/* ACTIONS */}

                  <div
                    className="
                      mt-4
                      flex
                      flex-col
                      gap-2
                      sm:flex-row
                    "
                  >

                    <button
                      type="button"
                      onClick={() =>
                        openTenant(
                          tenant
                        )
                      }
                      className="
                        inline-flex
                        flex-1
                        items-center
                        justify-center
                        gap-2
                        rounded-xl
                        border border-[#3b3280]
                        bg-[#17123d]
                        px-4 py-2.5
                        text-xs
                        font-semibold
                        text-[#A78BFA]
                        transition
                        hover:border-[#6C4AFF]
                        hover:bg-[#5C3FE0]/10
                        hover:text-white
                      "
                    >
                      <Users size={15} />

                      View Company Admins
                    </button>


                    <button
                      type="button"
                      onClick={() => {
                        openTenant(
                          tenant
                        );
                        setShowAddModal(true);
                      }}
                      className="
                        inline-flex
                        items-center
                        justify-center
                        gap-2
                        rounded-xl
                        bg-[#5C3FE0]
                        px-4 py-2.5
                        text-xs
                        font-semibold
                        text-white
                        shadow-lg
                        shadow-[#5C3FE0]/20
                        transition
                        hover:bg-[#6d51ec]
                      "
                    >
                      <UserPlus size={15} />

                      Add Admin
                    </button>

                  </div>

                </div>

              </div>
            )
          )}

        </div>
      )}


      {/* ======================================================
          ADD MODAL
      ====================================================== */}

      {showAddModal &&
        selectedTenant && (
          <AddCompanyAdminModal
            tenant={selectedTenant}
            formData={formData}
            step={registrationStep}
            otp={otp}
            initialPassword={initialPassword}
            confirmPassword={confirmPassword}
            submitting={submitting}
            formError={formError}
            successMessage={successMessage}
            onChange={handleChange}
            onOtpChange={setOtp}
            onPasswordChange={setInitialPassword}
            onConfirmPasswordChange={setConfirmPassword}
            onStart={handleStartRegistration}
            onVerify={handleVerifyOtp}
            onResend={handleResendOtp}
            onComplete={handleCompleteRegistration}
            onClose={closeAddModal}
          />
        )}

    </div>
  );
};


// ============================================================
// ADD COMPANY ADMIN MODAL - DETAILS / OTP / PASSWORD
// ============================================================

interface AddCompanyAdminModalProps {
  tenant: BackendTenant;
  formData: CompanyAdminRegistrationForm;
  step: 'details' | 'otp' | 'password';
  otp: string;
  initialPassword: string;
  confirmPassword: string;
  submitting: boolean;
  formError: string;
  successMessage: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onOtpChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  onStart: (event: React.FormEvent) => void;
  onVerify: (event: React.FormEvent) => void;
  onResend: () => void;
  onComplete: (event: React.FormEvent) => void;
  onClose: () => void;
}

const AddCompanyAdminModal: React.FC<AddCompanyAdminModalProps> = ({
  tenant,
  formData,
  step,
  otp,
  initialPassword,
  confirmPassword,
  submitting,
  formError,
  successMessage,
  onChange,
  onOtpChange,
  onPasswordChange,
  onConfirmPasswordChange,
  onStart,
  onVerify,
  onResend,
  onComplete,
  onClose,
}) => {
  const isDetailsStep = step === 'details';
  const isOtpStep = step === 'otp';
  const activeSubmit = isDetailsStep ? onStart : isOtpStep ? onVerify : onComplete;

  const inputClass = `w-full rounded-xl border border-[#2d2770] bg-[#0e0b2e] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-[#6C4AFF] disabled:opacity-50`;
  const labelClass = 'mb-2 block text-xs font-medium text-slate-400';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#2d2770] bg-[#09071e] shadow-2xl">
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#2d2770] bg-[#09071e] px-6 py-5">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck size={18} className="text-[#A78BFA]" />
              <h2 className="text-lg font-semibold text-white">Add Company Admin</h2>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Tenant: <span className="font-medium text-[#A78BFA]">{tenant.name}</span>
            </p>
            <p className="mt-1 text-[11px] text-slate-600">Company Admin is tenant-level and does not require a branch.</p>
          </div>
          <button type="button" onClick={onClose} disabled={submitting} className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white disabled:opacity-50">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'details', label: '1. Details' },
              { id: 'otp', label: '2. Verify email' },
              { id: 'password', label: '3. Set password' },
            ].map((item) => (
              <div key={item.id} className={`rounded-lg border px-2 py-2 text-center text-[10px] sm:text-xs ${step === item.id ? 'border-[#6C4AFF] bg-[#5C3FE0]/20 text-white' : 'border-[#2d2770] bg-[#0e0b2e] text-slate-500'}`}>
                {item.label}
              </div>
            ))}
          </div>

          {formError && (
            <div className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {successMessage && (
            <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          <div className="flex items-center gap-3 rounded-xl border border-[#2d2770] bg-[#0e0b2e] p-4">
            <Building2 size={19} className="text-[#A78BFA]" />
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-600">Selected Tenant</p>
              <p className="mt-0.5 text-sm font-semibold text-white">{tenant.name}</p>
              <p className="mt-0.5 font-mono text-[10px] text-slate-500">{tenant.code}</p>
            </div>
          </div>

          {isDetailsStep && (
            <form id="company-admin-details-form" onSubmit={activeSubmit} className="space-y-5">
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <Users size={15} className="text-[#A78BFA]" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Basic Information</h3>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <label className={labelClass}>Full Name *</label>
                    <input type="text" name="fullName" value={formData.fullName} onChange={onChange} disabled={submitting} placeholder="Enter full name" className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Email *</label>
                    <input type="email" name="email" value={formData.email} onChange={onChange} disabled={submitting} placeholder="admin@company.com" autoComplete="off" className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Employee Code *</label>
                    <input type="text" name="employeeCode" value={formData.employeeCode} onChange={onChange} disabled={submitting} placeholder="CA-001-001" className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Designation *</label>
                    <input type="text" name="designation" value={formData.designation} onChange={onChange} disabled={submitting} placeholder="Company Administrator" className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Department *</label>
                    <input type="text" name="department" value={formData.department} onChange={onChange} disabled={submitting} placeholder="Management" className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Salary Base</label>
                    <div className="relative">
                      <Banknote size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600" />
                      <input type="number" name="salaryBase" value={formData.salaryBase} onChange={onChange} disabled={submitting} min="0" step="0.01" className={`${inputClass} pl-10`} />
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelClass}>Avatar URL</label>
                    <input type="url" name="avatarUrl" value={formData.avatarUrl || ''} onChange={onChange} disabled={submitting} placeholder="https://..." className={inputClass} />
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-[#3b3280] bg-[#17123d]/50 p-4">
                <LockKeyhole size={17} className="mt-0.5 shrink-0 text-[#A78BFA]" />
                <div>
                  <p className="text-xs font-semibold text-white">Email verification required</p>
                  <p className="mt-1 text-[11px] leading-5 text-slate-500">An OTP will be sent to this email address. The account will not be created until the OTP is verified and an initial password is set.</p>
                </div>
              </div>
            </form>
          )}

          {isOtpStep && (
            <form id="company-admin-otp-form" onSubmit={activeSubmit} className="space-y-4">
              <div className="rounded-xl border border-[#2d2770] bg-[#0e0b2e] p-5 text-center">
                <Mail size={26} className="mx-auto mb-3 text-[#A78BFA]" />
                <h3 className="text-sm font-semibold text-white">Verify Company Admin email</h3>
                <p className="mt-2 text-xs text-slate-400">Enter the 6-digit OTP sent to</p>
                <p className="mt-1 break-all text-sm font-medium text-[#A78BFA]">{formData.email}</p>
              </div>
              <div>
                <label className={labelClass}>6-digit OTP</label>
                <input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(event) => onOtpChange(event.target.value.replace(/\D/g, '').slice(0, 6))} disabled={submitting} placeholder="000000" className={`${inputClass} text-center text-xl tracking-[0.5em]`} />
                <p className="mt-2 text-[10px] text-slate-500">The verification code expires after 5 minutes.</p>
              </div>
            </form>
          )}

          {step === 'password' && (
            <form id="company-admin-password-form" onSubmit={activeSubmit} className="space-y-4">
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4">
                <div className="flex items-center gap-2 text-emerald-300">
                  <CheckCircle2 size={17} />
                  <p className="text-sm font-semibold">Email verified</p>
                </div>
                <p className="mt-1 text-xs text-slate-400">Set the initial password for {formData.fullName}.</p>
              </div>
              <div>
                <label className={labelClass}>Initial Password *</label>
                <input type="password" value={initialPassword} onChange={(event) => onPasswordChange(event.target.value)} disabled={submitting} autoComplete="new-password" placeholder="Minimum 6 characters" className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Confirm Password *</label>
                <input type="password" value={confirmPassword} onChange={(event) => onConfirmPasswordChange(event.target.value)} disabled={submitting} autoComplete="new-password" placeholder="Re-enter password" className={inputClass} />
              </div>
            </form>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-[#2d2770] pt-5 sm:flex-row sm:justify-between">
            <button type="button" onClick={onClose} disabled={submitting} className="rounded-xl border border-[#2d2770] px-5 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white disabled:opacity-50">Cancel</button>
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              {isOtpStep && (
                <button type="button" onClick={onResend} disabled={submitting} className="rounded-xl border border-[#3b3280] px-5 py-2.5 text-sm font-medium text-[#A78BFA] hover:bg-[#5C3FE0]/10 disabled:opacity-50">Resend OTP</button>
              )}
              <button type="submit" form={isDetailsStep ? 'company-admin-details-form' : isOtpStep ? 'company-admin-otp-form' : 'company-admin-password-form'} disabled={submitting} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5C3FE0] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#5C3FE0]/20 hover:bg-[#6d51ec] disabled:opacity-50">
                {submitting ? <><Loader2 size={16} className="animate-spin" /> Processing...</> : isDetailsStep ? <><Mail size={16} /> Send OTP</> : isOtpStep ? <><ShieldCheck size={16} /> Verify OTP</> : <><UserPlus size={16} /> Create Company Admin</>}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};


// ============================================================
// DETAILS MODAL
// ============================================================

interface CompanyAdminDetailsModalProps {
  admin: CompanyAdmin;
  tenant: BackendTenant;
  onClose: () => void;
}

const CompanyAdminDetailsModal: React.FC<
  CompanyAdminDetailsModalProps
> = ({
  admin,
  tenant,
  onClose,
}) => {
  return (
    <div
      className="
        fixed inset-0 z-[60]
        flex items-center
        justify-center
        bg-black/70
        p-4
        backdrop-blur-sm
      "
      onMouseDown={(event) => {
        if (
          event.target ===
          event.currentTarget
        ) {
          onClose();
        }
      }}
    >

      <div
        className="
          max-h-[90vh]
          w-full max-w-xl
          overflow-y-auto
          rounded-2xl
          border border-[#2d2770]
          bg-[#09071e]
          shadow-2xl
        "
      >

        {/* HEADER */}

        <div
          className="
            flex items-center
            justify-between
            border-b border-[#2d2770]
            px-6 py-5
          "
        >

          <div className="flex items-center gap-3">

            <div
              className="
                flex h-11 w-11
                items-center
                justify-center
                rounded-full
                bg-[#5C3FE0]/20
                text-[#A78BFA]
              "
            >
              {admin.fullName
                ?.charAt(0)
                ?.toUpperCase() ||
                'A'}
            </div>

            <div>

              <h2 className="text-lg font-semibold text-white">
                Admin Details
              </h2>

              <p className="text-xs text-slate-500">
                Company Administrator
              </p>

            </div>

          </div>

          <button
            type="button"
            onClick={onClose}
            className="
              rounded-lg
              p-2
              text-slate-400
              hover:bg-white/5
              hover:text-white
            "
          >
            <X size={20} />
          </button>

        </div>


        {/* BODY */}

        <div className="space-y-5 p-6">

          {/* TENANT */}

          <div
            className="
              rounded-xl
              border border-[#2d2770]
              bg-[#0e0b2e]
              p-4
            "
          >

            <div className="flex items-center gap-3">

              <Building2
                size={18}
                className="text-[#A78BFA]"
              />

              <div>

                <p className="text-[10px] uppercase tracking-wider text-slate-600">
                  Tenant
                </p>

                <p className="mt-1 text-sm font-semibold text-white">
                  {tenant.name}
                </p>

                <p className="mt-1 font-mono text-[10px] text-slate-500">
                  {tenant.code}
                </p>

              </div>

            </div>

          </div>


          {/* DETAILS */}

          <div
            className="
              grid
              grid-cols-1
              gap-4
              sm:grid-cols-2
            "
          >

            <DetailItem
              label="Full Name"
              value={admin.fullName}
              icon={
                <Users size={14} />
              }
            />

            <DetailItem
              label="Email"
              value={admin.email}
              icon={
                <Mail size={14} />
              }
            />

            <DetailItem
              label="Employee Code"
              value={
                admin.employeeCode ||
                '—'
              }
              icon={
                <Hash size={14} />
              }
            />

            <DetailItem
              label="Role"
              value="Company Admin"
              icon={
                <ShieldCheck size={14} />
              }
            />

            <DetailItem
              label="Designation"
              value={
                admin.designation ||
                '—'
              }
              icon={
                <BriefcaseBusiness
                  size={14}
                />
              }
            />

            <DetailItem
              label="Department"
              value={
                admin.department ||
                '—'
              }
              icon={
                <BriefcaseBusiness
                  size={14}
                />
              }
            />

            <DetailItem
              label="Salary Base"
              value={
                admin.salaryBase != null
                  ? String(
                      admin.salaryBase
                    )
                  : '—'
              }
              icon={
                <Banknote size={14} />
              }
            />

            <DetailItem
              label="Branch"
              value="All Branches / Tenant Level"
              icon={
                <Building2 size={14} />
              }
            />

          </div>


          {/* STATUS */}

          <div
            className={`
              rounded-xl
              border p-4
              ${
                admin.isActive
                  ? 'border-emerald-500/20 bg-emerald-500/10'
                  : 'border-red-500/20 bg-red-500/10'
              }
            `}
          >

            <div className="flex items-center gap-3">

              <div
                className={`
                  h-2.5 w-2.5
                  rounded-full
                  ${
                    admin.isActive
                      ? 'bg-emerald-400'
                      : 'bg-red-400'
                  }
                `}
              />

              <div>

                <p
                  className={`
                    text-sm font-semibold
                    ${
                      admin.isActive
                        ? 'text-emerald-300'
                        : 'text-red-300'
                    }
                  `}
                >
                  {admin.isActive
                    ? 'Active'
                    : 'Inactive'}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  Company Admin account status
                </p>

              </div>

            </div>

          </div>

        </div>

      </div>

    </div>
  );
};


// ============================================================
// DETAIL ITEM
// ============================================================

interface DetailItemProps {
  label: string;
  value: string;
  icon: React.ReactNode;
}

const DetailItem: React.FC<
  DetailItemProps
> = ({
  label,
  value,
  icon,
}) => {
  return (
    <div
      className="
        rounded-xl
        border border-[#231e54]
        bg-[#0e0b2e]
        p-4
      "
    >

      <p className="text-[9px] uppercase tracking-wider text-slate-600">
        {label}
      </p>

      <p className="mt-2 flex items-center gap-2 text-xs text-slate-300">
        <span className="text-slate-600">
          {icon}
        </span>

        <span className="break-words">
          {value}
        </span>
      </p>

    </div>
  );
};