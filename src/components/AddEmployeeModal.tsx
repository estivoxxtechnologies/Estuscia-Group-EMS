
import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  UserPlus,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Mail,
  ShieldCheck,
  LockKeyhole,
  RefreshCw,
} from 'lucide-react';

import { useApp } from '../context/AppContext';
import { getBranches } from '../api/branches';
import { Branch } from '../types/branch';
import {
  startEmployeeRegistration,
  verifyEmployeeRegistrationOtp,
  completeEmployeeRegistration,
  resendEmployeeRegistrationOtp,
  DuplicatePendingRegistrationError,
} from '../api/userRegistration';
import {
  getRoles,
  BackendRole,
} from '../api/roles';
import { toast } from 'react-toastify';

type RegistrationStep = 'details' | 'otp' | 'password';

export const AddEmployeeModal: React.FC = () => {
  const {
    isAddEmployeeOpen,
    setIsAddEmployeeOpen,
    currentUser,
  } = useApp();

  // ============================================================
  // CURRENT USER / PERMISSIONS
  // ============================================================

  const currentUserRole =
    currentUser?.roleName?.trim().toLowerCase() ?? '';

  const isCurrentUserCompanyAdmin =
    currentUserRole === 'company_admin';

  const isCurrentUserHrOps =
    currentUserRole === 'hr_ops';

  const currentHrHasFixedBranch =
    isCurrentUserHrOps &&
    currentUser?.branchId !== null &&
    currentUser?.branchId !== undefined;

  // ============================================================
  // FORM STATE
  // ============================================================

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');

  const [department, setDepartment] = useState('');
  const [designation, setDesignation] = useState('Senior');

  /*
    branchId meanings:

    ''     = nothing selected yet
    null   = Full Access
    number = specific branch
  */
  const [branchId, setBranchId] =
    useState<number | null | ''>('');

  const [roleNumber, setRoleNumber] =
    useState<number | ''>('');

  const [salaryBase, setSalaryBase] =
    useState<number>(6000);

  // ============================================================
  // REGISTRATION STATE
  // ============================================================

  const [registrationStep, setRegistrationStep] =
    useState<RegistrationStep>('details');

  const [pendingRegistrationId, setPendingRegistrationId] =
    useState<number | null>(null);

  const [duplicatePendingRegistrationId, setDuplicatePendingRegistrationId] =
    useState<number | null>(null);

  // ============================================================
  // BACKEND DATA
  // ============================================================

  const [branches, setBranches] =
    useState<Branch[]>([]);

  const [roles, setRoles] =
    useState<BackendRole[]>([]);

  // ============================================================
  // UI STATE
  // ============================================================

  const [isLoadingBranches, setIsLoadingBranches] =
    useState(false);

  const [isLoadingRoles, setIsLoadingRoles] =
    useState(false);

  const [isSubmitting, setIsSubmitting] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  // ============================================================
  // ROLE RULES
  // ============================================================

  /*
    Role 1 = super_admin
    Role 2 = company_admin
    Role 3 = hr_ops

    Employee registration cannot create:
    - Super Admin
    - Company Admin

    Only CompanyAdmin and HR Ops roles support Full Access.
  */
  const selectedRoleHasFullAccessOption =
    roleNumber === 2 ||
    roleNumber === 3;

  /*
    Full Access is allowed when:

    - logged-in user is CompanyAdmin
    OR
    - logged-in user is HR Ops with no fixed branch

    Fixed-branch HR is NEVER allowed Full Access.
  */
  const canAssignFullAccess =
    selectedRoleHasFullAccessOption &&
    (
      isCurrentUserCompanyAdmin ||
      (
        isCurrentUserHrOps &&
        !currentHrHasFixedBranch
      )
    );

  // ============================================================
  // ACTIVE BRANCHES AVAILABLE TO CURRENT USER
  // ============================================================

  const availableBranches = useMemo(() => {
    const activeBranches = branches.filter(
      (branch) => branch.isActive
    );

    // CompanyAdmin -> all active branches
    if (isCurrentUserCompanyAdmin) {
      return activeBranches;
    }

    // HR Ops without a fixed branch -> all active branches
    if (
      isCurrentUserHrOps &&
      !currentHrHasFixedBranch
    ) {
      return activeBranches;
    }

    // HR Ops with fixed branch -> ONLY own branch
    if (
      isCurrentUserHrOps &&
      currentHrHasFixedBranch
    ) {
      return activeBranches.filter(
        (branch) =>
          branch.id === currentUser?.branchId
      );
    }

    return activeBranches;
  }, [
    branches,
    isCurrentUserCompanyAdmin,
    isCurrentUserHrOps,
    currentHrHasFixedBranch,
    currentUser?.branchId,
  ]);

  // ============================================================
  // ACTIVE EMPLOYEE ROLES
  // ============================================================

  const availableRoles = useMemo(() => {
    return roles.filter(
      (role) =>
        role.isActive &&
        role.roleNumber !== 1 &&
        role.roleNumber !== 2
    );
  }, [roles]);

  // ============================================================
  // LOAD BRANCHES + ROLES
  // ============================================================

  useEffect(() => {
    if (!isAddEmployeeOpen) {
      return;
    }

    const loadData = async () => {
      try {
        setError(null);
        setIsLoadingBranches(true);
        setIsLoadingRoles(true);

        const [
          branchData,
          roleData,
        ] = await Promise.all([
          getBranches(),
          getRoles(),
        ]);

        const activeBranches =
          branchData.filter(
            (branch) => branch.isActive
          );

        const activeEmployeeRoles =
          roleData.filter(
            (role) =>
              role.isActive &&
              role.roleNumber !== 1 &&
              role.roleNumber !== 2
          );

        setBranches(branchData);
        setRoles(roleData);

        // --------------------------------------------------------
        // Select first available employee role
        // --------------------------------------------------------

        if (
          roleNumber === '' &&
          activeEmployeeRoles.length > 0
        ) {
          const firstRole =
            activeEmployeeRoles[0];

          const firstRoleNumber =
            firstRole.roleNumber;

          setRoleNumber(firstRoleNumber);

          /*
            Fixed-branch HR ALWAYS gets their own branch.
          */
          if (currentHrHasFixedBranch) {
            setBranchId(
              currentUser?.branchId ?? ''
            );
          }
          else if (
            firstRoleNumber === 2 ||
            firstRoleNumber === 3
          ) {
            setBranchId(null);
          }
          else if (activeBranches.length > 0) {
            setBranchId(
              activeBranches[0].id
            );
          }
          else {
            setBranchId('');
          }
        }

        // --------------------------------------------------------
        // Synchronize existing role and branch selection
        // --------------------------------------------------------

        if (roleNumber !== '') {
          if (currentHrHasFixedBranch) {
            setBranchId(
              currentUser?.branchId ?? ''
            );
          }
          else if (
            roleNumber === 2 ||
            roleNumber === 3
          ) {
            if (
              branchId !== null &&
              branchId !== '' &&
              !activeBranches.some(
                (branch) =>
                  branch.id === branchId
              )
            ) {
              setBranchId(null);
            }
          }
          else {
            if (
              branchId === null ||
              branchId === ''
            ) {
              if (activeBranches.length > 0) {
                setBranchId(
                  activeBranches[0].id
                );
              }
            }
          }
        }
      } catch (err) {
        console.error(
          'Failed to load employee form data:',
          err
        );

        setError(
          err instanceof Error
            ? err.message
            : 'Failed to load branches and roles.'
        );
      } finally {
        setIsLoadingBranches(false);
        setIsLoadingRoles(false);
      }
    };

    loadData();

    // We intentionally load when modal opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAddEmployeeOpen]);

  // ============================================================
  // ROLE CHANGE
  // ============================================================

  const handleRoleChange = (
    newRoleNumber: number | ''
  ) => {
    setRoleNumber(newRoleNumber);
    setError(null);

    if (newRoleNumber === '') {
      setBranchId('');
      return;
    }

    /*
      FIXED HR:
      Employees must belong to the HR's branch.
    */
    if (currentHrHasFixedBranch) {
      setBranchId(
        currentUser?.branchId ?? ''
      );
      return;
    }

    /*
      Roles 2 and 3 support Full Access.
      Role 2 is excluded from this registration form
      because Company Admin creation is separate.
    */
    if (
      newRoleNumber === 2 ||
      newRoleNumber === 3
    ) {
      setBranchId(null);
      return;
    }

    setBranchId('');
  };

  // ============================================================
  // BRANCH CHANGE
  // ============================================================

  const handleBranchChange = (
    value: string
  ) => {
    setError(null);

    if (currentHrHasFixedBranch) {
      setBranchId(
        currentUser?.branchId ?? ''
      );
      return;
    }

    if (
      value === 'full-access' &&
      canAssignFullAccess
    ) {
      setBranchId(null);
      return;
    }

    if (!value) {
      setBranchId('');
      return;
    }

    const selectedId = Number(value);

    const selectedBranch =
      availableBranches.find(
        (branch) =>
          branch.id === selectedId
      );

    if (!selectedBranch) {
      setBranchId('');
      return;
    }

    setBranchId(selectedId);
  };

  // ============================================================
  // RESET
  // ============================================================

  const resetForm = () => {
    setName('');
    setEmail('');
    setEmployeeCode('');

    setPassword('');
    setConfirmPassword('');
    setOtp('');

    setDepartment('');
    setDesignation('Senior');

    setBranchId('');
    setRoleNumber('');

    setSalaryBase(6000);

    setRegistrationStep('details');
    setPendingRegistrationId(null);
    setDuplicatePendingRegistrationId(null);

    setError(null);
  };

  // ============================================================
  // CLOSE
  // ============================================================

  const handleClose = () => {
    if (isSubmitting) {
      return;
    }

    resetForm();
    setIsAddEmployeeOpen(false);
  };

  // ============================================================
  // VALIDATE EMPLOYEE DETAILS
  // ============================================================

  const validateEmployeeDetails = (): boolean => {
    if (!name.trim()) {
      setError('Full name is required.');
      return false;
    }

    if (!email.trim()) {
      setError('Email is required.');
      return false;
    }

    if (!employeeCode.trim()) {
      setError('Employee code is required.');
      return false;
    }

    if (!department.trim()) {
      setError('Department is required.');
      return false;
    }

    if (!designation.trim()) {
      setError('Designation is required.');
      return false;
    }

    if (roleNumber === '') {
      setError('Please select a role.');
      return false;
    }

    if (roleNumber === 1 || roleNumber === 2) {
      setError(
        'Super Admin and Company Admin cannot be created through employee registration.'
      );
      return false;
    }

    // ----------------------------------------------------------
    // FIXED HR VALIDATION
    // ----------------------------------------------------------

    if (currentHrHasFixedBranch) {
      const assignedBranchId =
        currentUser?.branchId;

      if (
        assignedBranchId === null ||
        assignedBranchId === undefined
      ) {
        setError(
          'Your HR account does not have a valid assigned branch.'
        );
        return false;
      }

      if (
        branchId !== assignedBranchId
      ) {
        setError(
          'You can only assign employees to your assigned branch.'
        );
        return false;
      }
    }

    // ----------------------------------------------------------
    // FULL ACCESS / BRANCH VALIDATION
    // ----------------------------------------------------------

    if (selectedRoleHasFullAccessOption) {
      if (branchId === '') {
        setError(
          'Please select a branch or Full Access.'
        );
        return false;
      }

      if (
        branchId === null &&
        !canAssignFullAccess
      ) {
        setError(
          'You are not allowed to assign Full Access.'
        );
        return false;
      }
    } else {
      if (
        branchId === '' ||
        branchId === null
      ) {
        setError('Please select a branch.');
        return false;
      }
    }

    // ----------------------------------------------------------
    // VALIDATE ACTUAL BRANCH
    // ----------------------------------------------------------

    if (typeof branchId === 'number') {
      const branchExists =
        availableBranches.some(
          (branch) =>
            branch.id === branchId
        );

      if (!branchExists) {
        setError(
          'The selected branch is not available for your account.'
        );
        return false;
      }
    }

    // ----------------------------------------------------------
    // SALARY
    // ----------------------------------------------------------

    if (
      !Number.isFinite(salaryBase) ||
      salaryBase < 0
    ) {
      setError('Please enter a valid salary.');
      return false;
    }

    return true;
  };

  // ============================================================
  // STEP 1: START EMPLOYEE REGISTRATION
  // ============================================================

  const handleSubmit = async (
    e: React.FormEvent
  ) => {
    e.preventDefault();
    setError(null);

    if (!validateEmployeeDetails()) {
      return;
    }

    const request = {
      fullName: name.trim(),
      email: email.trim().toLowerCase(),
      employeeCode: employeeCode.trim(),
      roleNumber: roleNumber as number,
      designation: designation.trim(),
      department: department.trim(),
      salaryBase,
      branchId: branchId === '' ? null : branchId,
      avatarUrl: '',
    };

    try {
      setIsSubmitting(true);

      const response =
        await startEmployeeRegistration(request);

      setPendingRegistrationId(
        response.pendingRegistrationId
      );

      setOtp('');
      setRegistrationStep('otp');

      toast.success(
        'Registration OTP sent to the employee email.'
      );
    } catch (err) {
      console.error(
        'Failed to start employee registration:',
        err
      );

      if (err instanceof DuplicatePendingRegistrationError) {
        setDuplicatePendingRegistrationId(
          err.pendingRegistrationId
        );
        setError(err.message);
        return;
      }

      const message =
        err instanceof Error
          ? err.message
          : 'Failed to start employee registration.';

      setDuplicatePendingRegistrationId(null);
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // ============================================================
  // CONTINUE AN EXISTING PENDING REGISTRATION
  // ============================================================

  const handleContinueExistingRegistration = () => {
    if (!duplicatePendingRegistrationId || duplicatePendingRegistrationId <= 0) {
      setError('The existing registration could not be identified. Please contact your administrator.');
      return;
    }

    setPendingRegistrationId(duplicatePendingRegistrationId);
    setDuplicatePendingRegistrationId(null);
    setOtp('');
    setError(null);
    setRegistrationStep('otp');

    toast.info(
      'Continuing the existing registration. Enter the OTP sent to the employee email.'
    );
  };

  // ============================================================
  // STEP 2: VERIFY EMPLOYEE EMAIL OTP
  // ============================================================

  const handleVerifyOtp = async (
    e: React.FormEvent
  ) => {
    e.preventDefault();
    setError(null);

    if (!pendingRegistrationId) {
      setError(
        'Registration session not found. Please restart.'
      );
      return;
    }

    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Enter the valid 6-digit OTP.');
      return;
    }

    try {
      setIsSubmitting(true);

      await verifyEmployeeRegistrationOtp({
        pendingRegistrationId,
        otp: otp.trim(),
      });

      setRegistrationStep('password');

      setPassword('');
      setConfirmPassword('');

      toast.success(
        'Employee email verified successfully.'
      );
    } catch (err) {
      console.error(
        'OTP verification failed:',
        err
      );

      const message =
        err instanceof Error
          ? err.message
          : 'OTP verification failed.';

      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // ============================================================
  // RESEND EMPLOYEE REGISTRATION OTP
  // ============================================================

  const handleResendOtp = async () => {
    if (!pendingRegistrationId) {
      setError('Registration session not found.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      await resendEmployeeRegistrationOtp(
        pendingRegistrationId
      );

      setOtp('');

      toast.success(
        'A new OTP has been sent to the employee email.'
      );
    } catch (err) {
      console.error(
        'Failed to resend registration OTP:',
        err
      );

      const message =
        err instanceof Error
          ? err.message
          : 'Failed to resend OTP.';

      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // ============================================================
  // STEP 3: COMPLETE EMPLOYEE REGISTRATION
  // ============================================================

  const handleCompleteRegistration = async (
    e: React.FormEvent
  ) => {
    e.preventDefault();
    setError(null);

    if (!pendingRegistrationId) {
      setError(
        'Registration session not found. Please restart.'
      );
      return;
    }

    if (password.length < 8) {
      setError(
        'Password must be at least 8 characters.'
      );
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    try {
      setIsSubmitting(true);

      await completeEmployeeRegistration({
        pendingRegistrationId,
        password,
        confirmPassword,
      });

      resetForm();
      setIsAddEmployeeOpen(false);

      toast.success(
        'Employee registered successfully.'
      );

      window.dispatchEvent(
        new Event('employee-created')
      );
    } catch (err) {
      console.error(
        'Failed to complete employee registration:',
        err
      );

      const message =
        err instanceof Error
          ? err.message
          : 'Failed to complete employee registration.';

      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // ============================================================
  // FORM SUBMISSION BY CURRENT STEP
  // ============================================================

  const handleStepSubmit = (
    e: React.FormEvent
  ) => {
    if (registrationStep === 'details') {
      void handleSubmit(e);
      return;
    }

    if (registrationStep === 'otp') {
      void handleVerifyOtp(e);
      return;
    }

    void handleCompleteRegistration(e);
  };

  // ============================================================
  // CLOSED
  // ============================================================

  if (!isAddEmployeeOpen) {
    return null;
  }

  // ============================================================
  // STEP TITLES
  // ============================================================

  const stepTitle =
    registrationStep === 'details'
      ? 'Add Employee'
      : registrationStep === 'otp'
        ? 'Verify Employee Email'
        : 'Set Employee Password';

  const stepDescription =
    registrationStep === 'details'
      ? 'Enter employee information and assign access'
      : registrationStep === 'otp'
        ? 'Enter the 6-digit OTP shared by the employee'
        : 'Create the employee account password';

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto">

      <div className="relative w-full max-w-2xl bg-[#09071e] border border-[#2d2770] rounded-2xl shadow-2xl overflow-hidden my-8">

        {/* =====================================================
            HEADER
        ====================================================== */}

        <div className="flex items-center justify-between px-6 py-4 bg-[#0e0b2e] border-b border-[#231e54]">

          <div className="flex items-center gap-2.5">

            <div className="p-2 rounded-lg bg-[#5C3FE0]/20 text-[#A78BFA] border border-[#5C3FE0]/30">
              {registrationStep === 'details' ? (
                <UserPlus className="w-5 h-5" />
              ) : registrationStep === 'otp' ? (
                <Mail className="w-5 h-5" />
              ) : (
                <LockKeyhole className="w-5 h-5" />
              )}
            </div>

            <div>
              <h2 className="text-base font-bold text-white leading-tight">
                {stepTitle}
              </h2>

              <p className="text-xs text-slate-400">
                {stepDescription}
              </p>
            </div>

          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="p-1.5 rounded-lg hover:bg-[#1f1857] text-slate-400 hover:text-white disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>

        </div>

        {/* =====================================================
            PROGRESS INDICATOR
        ====================================================== */}

        <div className="px-6 pt-5">

          <div className="flex items-center gap-2">

            {[
              { id: 'details', label: 'Details' },
              { id: 'otp', label: 'Email OTP' },
              { id: 'password', label: 'Password' },
            ].map((step, index) => {
              const currentIndex =
                registrationStep === 'details'
                  ? 0
                  : registrationStep === 'otp'
                    ? 1
                    : 2;

              const isCompleted = index < currentIndex;
              const isCurrent = index === currentIndex;

              return (
                <React.Fragment key={step.id}>

                  <div className="flex items-center gap-2">

                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold border ${
                        isCompleted
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : isCurrent
                            ? 'bg-[#5C3FE0] border-[#5C3FE0] text-white'
                            : 'bg-[#140f3d] border-[#2d2770] text-slate-500'
                      }`}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        index + 1
                      )}
                    </div>

                    <span
                      className={`text-[10px] font-semibold ${
                        isCurrent || isCompleted
                          ? 'text-white'
                          : 'text-slate-500'
                      }`}
                    >
                      {step.label}
                    </span>

                  </div>

                  {index < 2 && (
                    <div className="flex-1 h-px bg-[#2d2770]" />
                  )}

                </React.Fragment>
              );
            })}

          </div>

        </div>

        {/* =====================================================
            FORM
        ====================================================== */}

        <form
          onSubmit={handleStepSubmit}
          className="p-6 space-y-4 text-xs text-slate-200"
        >

          {/* ERROR */}

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300">

              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />

              <span className="whitespace-pre-line break-words">
                {error}
              </span>

            </div>
          )}

          {registrationStep === 'details' &&
            duplicatePendingRegistrationId !== null && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-amber-300">
                      Registration Already Pending
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      An employee registration already exists for this email address or employee code. Continue the existing registration to verify the OTP instead of creating another pending record.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleContinueExistingRegistration}
                  disabled={isSubmitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold text-[#160f2b] transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Mail className="h-4 w-4" />
                  Continue Existing Registration
                </button>
              </div>
            )}

          {/* ===================================================
              STEP 1: EMPLOYEE DETAILS
          ==================================================== */}

          {registrationStep === 'details' && (
            <>

              {/* NAME + EMAIL */}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Full Name *
                  </label>

                  <input
                    type="text"
                    required
                    placeholder="e.g. Jonathan Hayes"
                    value={name}
                    onChange={(e) =>
                      setName(e.target.value)
                    }
                    disabled={isSubmitting}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0e0b2e] border border-[#2d2770] text-white focus:outline-none focus:border-[#5C3FE0] disabled:opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Corporate Email *
                  </label>

                  <input
                    type="email"
                    required
                    placeholder="jonathan.hayes@estusciagroup.com"
                    value={email}
                    onChange={(e) =>
                      setEmail(e.target.value)
                    }
                    disabled={isSubmitting}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0e0b2e] border border-[#2d2770] text-white focus:outline-none focus:border-[#5C3FE0] disabled:opacity-50"
                  />
                </div>

              </div>

              {/* EMPLOYEE CODE */}

              <div>

                <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Employee Code *
                </label>

                <input
                  type="text"
                  required
                  placeholder="EST-ADV-001"
                  value={employeeCode}
                  onChange={(e) =>
                    setEmployeeCode(e.target.value)
                  }
                  disabled={isSubmitting}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#0e0b2e] border border-[#2d2770] text-[#A78BFA] font-mono focus:outline-none focus:border-[#5C3FE0] disabled:opacity-50"
                />

              </div>

              {/* ROLE + BRANCH */}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                <div>

                  <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Role *
                  </label>

                  <select
                    required
                    value={roleNumber}
                    onChange={(e) =>
                      handleRoleChange(
                        e.target.value
                          ? Number(e.target.value)
                          : ''
                      )
                    }
                    disabled={
                      isLoadingRoles ||
                      isSubmitting
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#0e0b2e] border border-[#2d2770] text-white focus:outline-none focus:border-[#5C3FE0] disabled:opacity-50"
                  >

                    <option value="">
                      {isLoadingRoles
                        ? 'Loading roles...'
                        : 'Select role'}
                    </option>

                    {availableRoles.map(
                      (role) => (
                        <option
                          key={role.roleNumber}
                          value={role.roleNumber}
                        >
                          {role.displayName}
                        </option>
                      )
                    )}

                  </select>

                </div>

                <div>

                  <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Branch *
                  </label>

                  <select
                    required
                    value={
                      currentHrHasFixedBranch
                        ? String(
                            currentUser?.branchId ?? ''
                          )
                        : branchId === null
                          ? 'full-access'
                          : branchId === ''
                            ? ''
                            : String(branchId)
                    }
                    onChange={(e) =>
                      handleBranchChange(
                        e.target.value
                      )
                    }
                    disabled={
                      isLoadingBranches ||
                      isSubmitting ||
                      roleNumber === '' ||
                      currentHrHasFixedBranch
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#0e0b2e] border border-[#2d2770] text-white focus:outline-none focus:border-[#5C3FE0] disabled:opacity-50"
                  >

                    <option value="">
                      {isLoadingBranches
                        ? 'Loading branches...'
                        : 'Select branch'}
                    </option>

                    {canAssignFullAccess && (
                      <option value="full-access">
                        Full Access
                      </option>
                    )}

                    {availableBranches.map(
                      (branch) => (
                        <option
                          key={branch.id}
                          value={branch.id}
                        >
                          {branch.branchName}
                          {branch.city
                            ? ` — ${branch.city}`
                            : ''}
                        </option>
                      )
                    )}

                  </select>

                  {currentHrHasFixedBranch && (
                    <p className="mt-1 text-[10px] text-amber-400">
                      You can only assign employees to your assigned branch.
                    </p>
                  )}

                  {selectedRoleHasFullAccessOption &&
                    branchId === null &&
                    canAssignFullAccess && (
                      <p className="mt-1 text-[10px] text-cyan-400">
                        This employee will have access across all branches.
                      </p>
                    )}

                </div>

              </div>

              {/* DEPARTMENT + DESIGNATION */}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                <div>

                  <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Department *
                  </label>

                  <input
                    type="text"
                    required
                    placeholder="Private Client Advisory"
                    value={department}
                    onChange={(e) =>
                      setDepartment(e.target.value)
                    }
                    disabled={isSubmitting}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0e0b2e] border border-[#2d2770] text-white focus:outline-none focus:border-[#5C3FE0] disabled:opacity-50"
                  />

                </div>

                <div>

                  <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Employee Level *
                  </label>

                  <select
                    required
                    value={designation}
                    onChange={(e) =>
                      setDesignation(e.target.value)
                    }
                    disabled={isSubmitting}
                    className="w-full px-3 py-2 rounded-xl bg-[#0e0b2e] border border-[#2d2770] text-white focus:outline-none focus:border-[#5C3FE0] disabled:opacity-50"
                  >

                    <option value="Senior">
                      Senior
                    </option>

                    <option value="Junior">
                      Junior
                    </option>

                  </select>

                </div>

              </div>

              {/* SALARY */}

              <div className="p-4 rounded-xl bg-[#0d0926] border border-[#231e54] space-y-3">

                <div className="text-[11px] font-bold text-[#A78BFA] uppercase tracking-wider">
                  Compensation
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

                  <div>

                    <label className="block text-[10px] text-slate-400 mb-1">
                      Basic Salary
                    </label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={salaryBase}
                      onChange={(e) =>
                        setSalaryBase(
                          Number(e.target.value)
                        )
                      }
                      disabled={isSubmitting}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#140f3d] border border-[#2d2770] text-white font-mono disabled:opacity-50"
                    />

                  </div>

                  <div>

                    <label className="block text-[10px] text-slate-400 mb-1">
                      Currency
                    </label>

                    <div className="px-2.5 py-1.5 rounded-lg bg-[#140f3d] border border-[#2d2770] text-slate-400">
                      {currentUser?.currency
                        ? `${currentUser.currency.symbol} ${currentUser.currency.code}`
                        : 'Branch currency'}
                    </div>

                  </div>

                </div>

                <p className="text-[10px] text-slate-500">
                  HRA, special allowances, and target allocation
                  are not stored in the current Users table.
                </p>

              </div>

              <div className="p-3 rounded-xl bg-[#5C3FE0]/10 border border-[#5C3FE0]/20 flex items-start gap-2">

                <Mail className="w-4 h-4 text-[#A78BFA] shrink-0 mt-0.5" />

                <p className="text-[10px] text-slate-300">
                  After submitting these details, an OTP will
                  be sent to the employee's email address.
                  The employee must share that OTP with you
                  for verification.
                </p>

              </div>

            </>
          )}

          {/* ===================================================
              STEP 2: OTP VERIFICATION
          ==================================================== */}

          {registrationStep === 'otp' && (
            <div className="space-y-5 py-3">

              <div className="text-center space-y-3">

                <div className="mx-auto w-14 h-14 rounded-2xl bg-[#5C3FE0]/20 border border-[#5C3FE0]/30 flex items-center justify-center">
                  <Mail className="w-7 h-7 text-[#A78BFA]" />
                </div>

                <div>

                  <h3 className="text-sm font-bold text-white">
                    Verify Employee Email
                  </h3>

                  <p className="mt-2 text-xs text-slate-400">
                    A verification code has been sent to:
                  </p>

                  <p className="mt-1 text-sm font-semibold text-[#A78BFA] break-all">
                    {email}
                  </p>

                </div>

              </div>

              <div className="max-w-sm mx-auto space-y-2">

                <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider text-center">
                  Enter 6-Digit OTP
                </label>

                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  placeholder="000000"
                  value={otp}
                  onChange={(e) =>
                    setOtp(
                      e.target.value
                        .replace(/\D/g, '')
                        .slice(0, 6)
                    )
                  }
                  disabled={isSubmitting}
                  className="w-full px-4 py-3 rounded-xl bg-[#0e0b2e] border border-[#2d2770] text-white text-center text-2xl font-mono tracking-[0.5em] focus:outline-none focus:border-[#5C3FE0] disabled:opacity-50"
                />

                <p className="text-[10px] text-slate-500 text-center">
                  Ask the employee to share the OTP received
                  in their email, then enter it here.
                </p>

              </div>

              <div className="flex items-center justify-center gap-2 text-[10px] text-amber-400">
                <ShieldCheck className="w-4 h-4" />
                <span>
                  OTP expires after 5 minutes.
                </span>
              </div>

              <div className="text-center">

                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#A78BFA] hover:text-white disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Resend OTP
                </button>

                <p className="mt-1 text-[10px] text-slate-500">
                  Resend is subject to the server's cooldown and rate limits.
                </p>

              </div>

            </div>
          )}

          {/* ===================================================
              STEP 3: PASSWORD
          ==================================================== */}

          {registrationStep === 'password' && (
            <div className="space-y-5 py-3">

              <div className="text-center space-y-3">

                <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                  <ShieldCheck className="w-7 h-7 text-emerald-400" />
                </div>

                <div>

                  <h3 className="text-sm font-bold text-white">
                    Email Successfully Verified
                  </h3>

                  <p className="mt-1 text-xs text-slate-400">
                    Create a password to activate the employee account.
                  </p>

                </div>

              </div>

              <div className="max-w-md mx-auto space-y-4">

                <div>

                  <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    New Password *
                  </label>

                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Minimum 8 characters"
                    value={password}
                    onChange={(e) =>
                      setPassword(e.target.value)
                    }
                    disabled={isSubmitting}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0e0b2e] border border-[#2d2770] text-white focus:outline-none focus:border-[#5C3FE0] disabled:opacity-50"
                  />

                </div>

                <div>

                  <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Confirm Password *
                  </label>

                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Enter password again"
                    value={confirmPassword}
                    onChange={(e) =>
                      setConfirmPassword(e.target.value)
                    }
                    disabled={isSubmitting}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0e0b2e] border border-[#2d2770] text-white focus:outline-none focus:border-[#5C3FE0] disabled:opacity-50"
                  />

                </div>

                {confirmPassword.length > 0 && (
                  <p
                    className={`text-[10px] ${
                      password === confirmPassword
                        ? 'text-emerald-400'
                        : 'text-red-400'
                    }`}
                  >
                    {password === confirmPassword
                      ? 'Passwords match.'
                      : 'Passwords do not match.'}
                  </p>
                )}

                <div className="p-3 rounded-xl bg-[#5C3FE0]/10 border border-[#5C3FE0]/20 flex items-start gap-2">

                  <LockKeyhole className="w-4 h-4 text-[#A78BFA] shrink-0 mt-0.5" />

                  <p className="text-[10px] text-slate-300">
                    The password will be securely hashed by the
                    backend before the employee account is created.
                  </p>

                </div>

              </div>

            </div>
          )}

          {/* ===================================================
              FOOTER
          ==================================================== */}

          <div className="pt-3 border-t border-[#231e54] flex items-center justify-end gap-3">

            {registrationStep !== 'details' && (
              <button
                type="button"
                onClick={() => {
                  setError(null);

                  if (registrationStep === 'password') {
                    setRegistrationStep('otp');
                  } else {
                    setRegistrationStep('details');
                  }
                }}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition-colors disabled:opacity-50"
              >
                Back
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition-colors disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={
                isSubmitting ||
                (
                  registrationStep === 'details' &&
                  (
                    isLoadingBranches ||
                    isLoadingRoles ||
                    roleNumber === ''
                  )
                ) ||
                (
                  registrationStep === 'otp' &&
                  otp.length !== 6
                ) ||
                (
                  registrationStep === 'password' &&
                  (
                    password.length < 8 ||
                    password !== confirmPassword
                  )
                )
              }
              className="px-5 py-2.5 rounded-xl bg-[#5C3FE0] hover:bg-[#7152FF] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-lg shadow-[#5C3FE0]/30 transition-all flex items-center gap-2"
            >

              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />

                  <span>
                    {registrationStep === 'details'
                      ? 'Sending OTP...'
                      : registrationStep === 'otp'
                        ? 'Verifying OTP...'
                        : 'Creating Employee...'}
                  </span>
                </>
              ) : (
                <>
                  {registrationStep === 'details' ? (
                    <>
                      <Mail className="w-4 h-4" />
                      <span>Send Verification OTP</span>
                    </>
                  ) : registrationStep === 'otp' ? (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Verify OTP</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Complete Registration</span>
                    </>
                  )}
                </>
              )}

            </button>

          </div>

        </form>
      </div>
    </div>
  );
};
