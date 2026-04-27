'use client';

import axios from 'axios';
import { Pencil, Plus, Trash2, Users, ChevronLeft, ChevronRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { Role, useAuth } from '../../auth-context';

const API_BASE_URL = 'http://localhost:8000/api/v1';

type ManagedUser = {
  id: string;
  user_id: string;
  full_name: string;
  employee_id: string;
  email?: string | null;
  phone?: string | null;
  is_active: boolean;
  is_locked: boolean;
  must_change_password: boolean;
  locale: string;
  timezone: string;
  login_failed_count: number;
  last_login_at?: string | null;
  roles: Role[];
  role_ids: string[];
};

type UserFormState = {
  user_id: string;
  password: string;
  full_name: string;
  employee_id: string;
  email: string;
  phone: string;
  is_active: boolean;
  is_locked: boolean;
  locale: string;
  timezone: string;
  role_ids: string[];
};

const initialFormState: UserFormState = {
  user_id: '',
  password: '',
  full_name: '',
  employee_id: '',
  email: '',
  phone: '',
  is_active: true,
  is_locked: false,
  locale: 'en',
  timezone: 'UTC',
  role_ids: [],
};

export default function UserManagementPage() {
  const { user, isAuthReady, hasPermission, refreshCurrentUser } = useAuth();
  const router = useRouter();

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [formState, setFormState] = useState<UserFormState>(initialFormState);
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalUsers, setTotalUsers] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const canViewUsers = hasPermission('user_management.view');
  const canCreateUsers = hasPermission('user_management.create');
  const canUpdateUsers = hasPermission('user_management.update');
  const canDeleteUsers = hasPermission('user_management.delete');

  useEffect(() => {
    if (!isAuthReady) {
      return;
    }

    if (!canViewUsers) {
      router.replace('/dashboard');
      return;
    }

    void loadData();
  }, [canViewUsers, isAuthReady, router, currentPage, pageSize]);

  const getAuthHeaders = () => {
    const token = localStorage.getItem('token');
    return { Authorization: `Bearer ${token}` };
  };

  const loadData = async () => {
    try {
      setLoading(true);
      setError('');
      const skip = (currentPage - 1) * pageSize;
      const [usersResponse, rolesResponse] = await Promise.all([
        axios.get(`${API_BASE_URL}/users`, {
          headers: getAuthHeaders(),
          params: { skip, limit: pageSize },
        }),
        axios.get(`${API_BASE_URL}/users/roles`, { headers: getAuthHeaders() }),
      ]);
      
      // Handle both paginated and non-paginated responses for backward compatibility
      if (usersResponse.data.items !== undefined) {
        setUsers(Array.isArray(usersResponse.data.items) ? usersResponse.data.items : []);
        setTotalUsers(usersResponse.data.total ?? 0);
        setTotalPages(usersResponse.data.total_pages ?? 1);
      } else if (Array.isArray(usersResponse.data)) {
        // Old format: direct array response
        setUsers(usersResponse.data);
        setTotalUsers(usersResponse.data.length);
        setTotalPages(Math.ceil(usersResponse.data.length / pageSize));
      } else {
        setUsers([]);
        setTotalUsers(0);
        setTotalPages(1);
      }
      
      setRoles(Array.isArray(rolesResponse.data) ? rolesResponse.data : []);
    } catch (loadError: any) {
      setUsers([]);
      setTotalUsers(0);
      setTotalPages(1);
      setError(loadError.response?.data?.detail || 'Unable to load user management data.');
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingUserId(null);
    setFormState(initialFormState);
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (managedUser: ManagedUser) => {
    setEditingUserId(managedUser.user_id);
    setFormState({
      user_id: managedUser.user_id,
      password: '',
      full_name: managedUser.full_name,
      employee_id: managedUser.employee_id,
      email: managedUser.email || '',
      phone: managedUser.phone || '',
      is_active: managedUser.is_active,
      is_locked: managedUser.is_locked,
      locale: managedUser.locale,
      timezone: managedUser.timezone,
      role_ids: managedUser.role_ids,
    });
    setError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingUserId(null);
    setFormState(initialFormState);
    setError('');
  };

  const handleRoleChange = (selectedOptions: HTMLSelectElement['options']) => {
    const roleIds = Array.from(selectedOptions)
      .filter((option) => option.selected)
      .map((option) => option.value);

    setFormState((prev) => ({ ...prev, role_ids: roleIds }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    if (!editingUserId && !formState.password.trim()) {
      setError('Password is required when creating a user.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');

      const payload = {
        user_id: formState.user_id.trim(),
        password: formState.password.trim() || undefined,
        full_name: formState.full_name.trim(),
        employee_id: formState.employee_id.trim(),
        email: formState.email.trim() || null,
        phone: formState.phone.trim() || null,
        is_active: formState.is_active,
        is_locked: formState.is_locked,
        locale: formState.locale.trim() || 'en',
        timezone: formState.timezone.trim() || 'UTC',
        role_ids: formState.role_ids,
      };

      if (editingUserId) {
        await axios.put(
          `${API_BASE_URL}/users/${editingUserId}`,
          payload,
          { headers: getAuthHeaders() }
        );
      } else {
        await axios.post(`${API_BASE_URL}/users`, payload, {
          headers: getAuthHeaders(),
        });
      }

      await Promise.all([loadData(), refreshCurrentUser()]);
      closeModal();
    } catch (submitError: any) {
      setError(submitError.response?.data?.detail || 'Unable to save user.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (managedUser: ManagedUser) => {
    const confirmed = window.confirm(`Deactivate user "${managedUser.user_id}"?`);
    if (!confirmed) {
      return;
    }

    try {
      setError('');
      await axios.delete(`${API_BASE_URL}/users/${managedUser.user_id}`, {
        headers: getAuthHeaders(),
      });
      await Promise.all([loadData(), refreshCurrentUser()]);
    } catch (deleteError: any) {
      setError(deleteError.response?.data?.detail || 'Unable to delete user.');
    }
  };

  if (!isAuthReady || !canViewUsers) {
    return (
      <div className="min-h-[calc(100vh-4rem-3rem)] rounded-[0px] bg-white shadow-[0_25px_70px_rgba(15,23,42,0.08)]" />
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem-3rem)] rounded-[0px] bg-white p-6 shadow-[0_25px_70px_rgba(15,23,42,0.08)]">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">Manage users and assign multiple roles.</p>
        </div>
        {canCreateUsers ? (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-sm bg-[#39b2e8] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#2f9fd1]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.2} />
            <span>Add User</span>
          </button>
        ) : null}
      </div>

      {error ? (
        <div className="mb-4 rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="min-w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-slate-500">
              <th className="px-4 py-3 font-medium">User ID</th>
              <th className="px-4 py-3 font-medium">Full Name</th>
              <th className="px-4 py-3 font-medium">Employee ID</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Roles</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Last Login</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                  Loading users...
                </td>
              </tr>
            ) : !users || users.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                  No users found.
                </td>
              </tr>
            ) : (
              users.map((managedUser) => (
                <tr key={managedUser.id} className="border-b border-slate-100 text-slate-700">
                  <td className="px-4 py-4 font-medium">{managedUser.user_id}</td>
                  <td className="px-4 py-4">{managedUser.full_name}</td>
                  <td className="px-4 py-4">{managedUser.employee_id}</td>
                  <td className="px-4 py-4">{managedUser.email || '-'}</td>
                  <td className="px-4 py-4">
                    <div className="flex flex-wrap gap-2">
                      {managedUser.roles.length > 0 ? (
                        managedUser.roles.map((role) => (
                          <span
                            key={role.id}
                            className="rounded-sm bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600"
                          >
                            {role.name}
                          </span>
                        ))
                      ) : (
                        <span className="text-slate-400">No role</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={`inline-flex rounded-sm px-2 py-1 text-xs font-medium ${
                        managedUser.is_active
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {managedUser.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-slate-500">
                    {managedUser.last_login_at
                      ? new Date(managedUser.last_login_at).toLocaleString()
                      : '-'}
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex items-center justify-end gap-2">
                      {canUpdateUsers ? (
                        <button
                          type="button"
                          onClick={() => openEditModal(managedUser)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-700"
                          aria-label={`Edit ${managedUser.user_id}`}
                        >
                          <Pencil className="h-4 w-4" strokeWidth={2} />
                        </button>
                      ) : null}
                      {canDeleteUsers ? (
                        <button
                          type="button"
                          onClick={() => handleDelete(managedUser)}
                          disabled={user?.id === managedUser.id}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-red-200 text-red-500 transition hover:bg-red-50 hover:text-red-600 disabled:border-slate-200 disabled:text-slate-300"
                          aria-label={`Delete ${managedUser.user_id}`}
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={2} />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      <div className="mt-6 flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
        <div className="text-sm text-slate-600">
          Showing {users.length === 0 ? 0 : (currentPage - 1) * pageSize + 1} to{' '}
          {Math.min(currentPage * pageSize, totalUsers)} of {totalUsers} users
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <label htmlFor="page-size" className="text-sm font-medium text-slate-700">
              Per page:
            </label>
            <select
              id="page-size"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="rounded-sm border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-[#2d5ea8] focus:ring-2 focus:ring-[#d7e4f8]"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:border-slate-100 disabled:text-slate-300"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={2} />
            </button>

            <div className="flex items-center gap-1">
              {Array.from({ length: Math.min(5, totalPages) }).map((_, i) => {
                let pageNum: number;
                if (totalPages <= 5) {
                  pageNum = i + 1;
                } else if (currentPage <= 3) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = currentPage - 2 + i;
                }

                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    className={`h-9 w-9 rounded-sm text-sm font-medium transition ${
                      pageNum === currentPage
                        ? 'bg-[#39b2e8] text-white'
                        : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:border-slate-100 disabled:text-slate-300"
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>

      {modalOpen ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/45 p-4">
          <button type="button" className="absolute inset-0" onClick={closeModal} aria-label="Close dialog" />
          <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col rounded-sm bg-white shadow-[0_24px_60px_rgba(15,23,42,0.26)]">
            <div className="flex flex-shrink-0 items-center justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h3 className="text-xl font-semibold text-slate-900">
                  {editingUserId ? 'Edit User' : 'Create User'}
                </h3>
                <p className="mt-1 text-sm text-slate-500">Assign one or more roles to this user.</p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="text-sm font-medium text-slate-400 transition hover:text-slate-600"
              >
                Close
              </button>
            </div>
            <form className="flex min-h-0 flex-1 flex-col overflow-y-auto" onSubmit={handleSubmit}>
              <div className="space-y-5 px-6 py-6 flex-1">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormInput
                  label="User ID"
                  value={formState.user_id}
                  disabled={Boolean(editingUserId)}
                  onChange={(value) => setFormState((prev) => ({ ...prev, user_id: value }))}
                />
                <FormInput
                  label={editingUserId ? 'New Password' : 'Password'}
                  type="password"
                  value={formState.password}
                  onChange={(value) => setFormState((prev) => ({ ...prev, password: value }))}
                  placeholder={editingUserId ? 'Leave blank to keep current password' : ''}
                />
                <FormInput
                  label="Full Name"
                  value={formState.full_name}
                  onChange={(value) => setFormState((prev) => ({ ...prev, full_name: value }))}
                />
                <FormInput
                  label="Employee ID"
                  value={formState.employee_id}
                  onChange={(value) => setFormState((prev) => ({ ...prev, employee_id: value }))}
                />
                <FormInput
                  label="Email"
                  value={formState.email}
                  onChange={(value) => setFormState((prev) => ({ ...prev, email: value }))}
                />
                <FormInput
                  label="Phone"
                  value={formState.phone}
                  onChange={(value) => setFormState((prev) => ({ ...prev, phone: value }))}
                />
                <FormInput
                  label="Locale"
                  value={formState.locale}
                  onChange={(value) => setFormState((prev) => ({ ...prev, locale: value }))}
                />
                <FormInput
                  label="Timezone"
                  value={formState.timezone}
                  onChange={(value) => setFormState((prev) => ({ ...prev, timezone: value }))}
                />
              </div>

              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-700">Roles</span>
                <select
                  multiple
                  value={formState.role_ids.map(String)}
                  onChange={(event) => handleRoleChange(event.target.options)}
                  className="min-h-36 w-full rounded-sm border border-slate-200 bg-white px-3 py-3 text-sm text-slate-800 outline-none transition focus:border-[#2d5ea8] focus:ring-2 focus:ring-[#d7e4f8]"
                >
                  {roles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </select>
                <span className="mt-2 block text-xs text-slate-400">Hold Ctrl/Cmd to select multiple roles.</span>
              </label>

              <div className="flex flex-wrap gap-6">
                <CheckboxField
                  label="Active"
                  checked={formState.is_active}
                  onChange={(checked) => setFormState((prev) => ({ ...prev, is_active: checked }))}
                />
                <CheckboxField
                  label="Locked"
                  checked={formState.is_locked}
                  onChange={(checked) => setFormState((prev) => ({ ...prev, is_locked: checked }))}
                />
              </div>

              {error ? (
                <div className="rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              ) : null}
              </div>

              <div className="flex flex-shrink-0 justify-end gap-3 border-t border-slate-100 px-6 py-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-sm border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-sm bg-[#39b2e8] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#2f9fd1] disabled:bg-[#90d5ef]"
                >
                  <Users className="h-4 w-4" strokeWidth={2} />
                  <span>{submitting ? 'Saving...' : editingUserId ? 'Save Changes' : 'Create User'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

type FormInputProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'password';
  placeholder?: string;
  disabled?: boolean;
};

function FormInput({
  label,
  value,
  onChange,
  type = 'text',
  placeholder = '',
  disabled = false,
}: FormInputProps) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-slate-700">{label}</span>
      <input
        type={type}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full rounded-sm border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#2d5ea8] focus:ring-2 focus:ring-[#d7e4f8] disabled:bg-slate-100 disabled:text-slate-400"
      />
    </label>
  );
}

type CheckboxFieldProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

function CheckboxField({ label, checked, onChange }: CheckboxFieldProps) {
  return (
    <label className="inline-flex items-center gap-2 text-sm text-slate-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 rounded border-slate-300 text-[#39b2e8] focus:ring-[#39b2e8]"
      />
      <span>{label}</span>
    </label>
  );
}
