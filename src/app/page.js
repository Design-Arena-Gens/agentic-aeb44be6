'use client';

import { startTransition, useEffect, useMemo, useState } from 'react';

const STORAGE_USERS_KEY = 'todo-app-users';
const STORAGE_SESSION_KEY = 'todo-app-active-user';

const emptyAuthForm = {
  email: '',
  password: '',
  name: '',
};

const emptyTodoForm = {
  title: '',
  details: '',
  dueDate: '',
  priority: 'medium',
};

const priorityStyles = {
  low: 'bg-emerald-100 text-emerald-900',
  medium: 'bg-amber-100 text-amber-900',
  high: 'bg-rose-100 text-rose-900',
};

export default function Home() {
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState(emptyAuthForm);
  const [authError, setAuthError] = useState('');
  const [loadingSession, setLoadingSession] = useState(true);

  const [activeUser, setActiveUser] = useState(null);
  const [todos, setTodos] = useState([]);
  const [todoForm, setTodoForm] = useState(emptyTodoForm);
  const [filters, setFilters] = useState({
    status: 'all',
    priority: 'all',
  });

  useEffect(() => {
    let cancelled = false;

    const sessionEmail = window.localStorage.getItem(STORAGE_SESSION_KEY);
    const finish = () => {
      if (cancelled) return;
      startTransition(() => {
        setLoadingSession(false);
      });
    };

    if (!sessionEmail) {
      finish();
      return () => {
        cancelled = true;
      };
    }

    const users = loadUsers();
    const sessionUser = users.find((user) => user.email === sessionEmail);
    if (sessionUser && !cancelled) {
      startTransition(() => {
        setActiveUser(sessionUser);
        setTodos(loadTodos(sessionUser.email));
      });
    } else if (!sessionUser) {
      window.localStorage.removeItem(STORAGE_SESSION_KEY);
    }
    finish();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!activeUser) return;
    saveTodos(activeUser.email, todos);
  }, [todos, activeUser]);

  const stats = useMemo(() => {
    const total = todos.length;
    const completed = todos.filter((todo) => todo.completed).length;
    const overdue = todos.filter((todo) => {
      if (!todo.dueDate || todo.completed) return false;
      return new Date(todo.dueDate) < today();
    }).length;
    return {
      total,
      completed,
      overdue,
      pending: total - completed,
    };
  }, [todos]);

  const filteredTodos = useMemo(() => {
    return [...todos]
      .sort((a, b) => {
        if (!a.dueDate && !b.dueDate) return b.createdAt - a.createdAt;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate) - new Date(b.dueDate);
      })
      .filter((todo) => {
        if (filters.status === 'completed' && !todo.completed) return false;
        if (filters.status === 'pending' && todo.completed) return false;
        if (filters.priority !== 'all' && todo.priority !== filters.priority) return false;
        return true;
      });
  }, [todos, filters]);

  const handleAuthInputChange = (event) => {
    const { name, value } = event.target;
    setAuthForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleTodoInputChange = (event) => {
    const { name, value } = event.target;
    setTodoForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleAuthSubmit = (event) => {
    event.preventDefault();
    setAuthError('');

    const email = authForm.email.trim().toLowerCase();
    const password = authForm.password.trim();
    const name = authForm.name.trim();

    if (!email || !password || (authMode === 'register' && !name)) {
      setAuthError('Vui lòng điền đầy đủ thông tin.');
      return;
    }

    const users = loadUsers();
    if (authMode === 'register') {
      const existing = users.find((user) => user.email === email);
      if (existing) {
        setAuthError('Email đã được sử dụng.');
        return;
      }
      const newUser = { email, password, name };
      const nextUsers = [...users, newUser];
      window.localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(nextUsers));
      window.localStorage.setItem(STORAGE_SESSION_KEY, email);
      setActiveUser(newUser);
      setTodos([]);
    } else {
      const found = users.find((user) => user.email === email && user.password === password);
      if (!found) {
        setAuthError('Thông tin đăng nhập không hợp lệ.');
        return;
      }
      window.localStorage.setItem(STORAGE_SESSION_KEY, email);
      setActiveUser(found);
      setTodos(loadTodos(email));
    }

    setAuthForm(emptyAuthForm);
  };

  const handleAddTodo = (event) => {
    event.preventDefault();

    const title = todoForm.title.trim();
    if (!title) return;

    const newTodo = {
      id: crypto.randomUUID(),
      title,
      details: todoForm.details.trim(),
      dueDate: todoForm.dueDate || '',
      priority: todoForm.priority,
      completed: false,
      createdAt: Date.now(),
    };

    setTodos((prev) => [newTodo, ...prev]);
    setTodoForm(emptyTodoForm);
  };

  const toggleTodo = (id) => {
    setTodos((prev) =>
      prev.map((todo) => (todo.id === id ? { ...todo, completed: !todo.completed } : todo)),
    );
  };

  const deleteTodo = (id) => {
    setTodos((prev) => prev.filter((todo) => todo.id !== id));
  };

  const logout = () => {
    window.localStorage.removeItem(STORAGE_SESSION_KEY);
    setActiveUser(null);
    setTodos([]);
    setAuthMode('login');
  };

  if (loadingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <span className="text-slate-500">Đang tải...</span>
      </div>
    );
  }

  if (!activeUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <div className="w-full max-w-md rounded-3xl bg-white p-10 shadow-2xl shadow-slate-200">
          <h1 className="mb-6 text-center text-2xl font-semibold text-slate-900">
            Tạo & quản lý công việc
          </h1>
          <div className="mb-6 flex rounded-full bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
              }}
              className={`flex-1 rounded-full px-4 py-2 text-sm font-medium transition ${
                authMode === 'login' ? 'bg-white shadow text-slate-900' : 'text-slate-500'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError('');
              }}
              className={`flex-1 rounded-full px-4 py-2 text-sm font-medium transition ${
                authMode === 'register' ? 'bg-white shadow text-slate-900' : 'text-slate-500'
              }`}
            >
              Đăng ký
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === 'register' && (
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="name">
                  Họ và tên
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  value={authForm.name}
                  onChange={handleAuthInputChange}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                  placeholder="Nguyễn Văn A"
                  autoComplete="name"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                value={authForm.email}
                onChange={handleAuthInputChange}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                placeholder="email@domain.com"
                autoComplete={authMode === 'login' ? 'email' : 'new-email'}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="password">
                Mật khẩu
              </label>
              <input
                id="password"
                name="password"
                type="password"
                value={authForm.password}
                onChange={handleAuthInputChange}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                placeholder="********"
                autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
              />
            </div>

            {authError && <p className="text-sm text-rose-500">{authError}</p>}

            <button
              type="submit"
              className="w-full rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-700"
            >
              {authMode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-white">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-5 py-14">
        <header className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-slate-900 px-8 py-10 text-white shadow-xl shadow-slate-200/40 md:flex-row md:items-center">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-slate-300">Xin chào</p>
            <h1 className="text-3xl font-semibold leading-tight md:text-4xl">
              {activeUser.name || activeUser.email}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-2xl bg-white/10 px-5 py-3 text-sm">
              <p className="text-xs uppercase tracking-wide text-slate-300">Email</p>
              <p className="font-medium">{activeUser.email}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-slate-900 transition hover:bg-slate-200"
            >
              Đăng xuất
            </button>
          </div>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Tổng công việc" value={stats.total} accent="from-sky-100 to-sky-50" />
          <StatCard label="Hoàn thành" value={stats.completed} accent="from-emerald-100 to-emerald-50" />
          <StatCard label="Đang thực hiện" value={stats.pending} accent="from-amber-100 to-amber-50" />
          <StatCard label="Quá hạn" value={stats.overdue} accent="from-rose-100 to-rose-50" />
        </section>

        <section className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-lg shadow-slate-200/40">
            <div className="mb-6 flex flex-wrap items-center gap-3">
              <h2 className="text-xl font-semibold text-slate-900">Danh sách công việc</h2>
              <FilterChip
                label="Tất cả"
                active={filters.status === 'all'}
                onClick={() => setFilters((prev) => ({ ...prev, status: 'all' }))}
              />
              <FilterChip
                label="Chưa hoàn thành"
                active={filters.status === 'pending'}
                onClick={() => setFilters((prev) => ({ ...prev, status: 'pending' }))}
              />
              <FilterChip
                label="Đã hoàn thành"
                active={filters.status === 'completed'}
                onClick={() => setFilters((prev) => ({ ...prev, status: 'completed' }))}
              />
            </div>

            <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-500">Ưu tiên:</span>
              {['all', 'high', 'medium', 'low'].map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, priority: item }))}
                  className={`rounded-full border px-3 py-1 ${
                    filters.priority === item
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {priorityLabel(item)}
                </button>
              ))}
            </div>

            {filteredTodos.length === 0 ? (
              <EmptyState />
            ) : (
              <ul className="space-y-3">
                {filteredTodos.map((todo) => {
                  const isOverdue =
                    todo.dueDate && !todo.completed && new Date(todo.dueDate) < today();
                  return (
                    <li
                      key={todo.id}
                      className="group flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-slate-300 hover:shadow-md"
                    >
                      <input
                        type="checkbox"
                        checked={todo.completed}
                        onChange={() => toggleTodo(todo.id)}
                        className="mt-1 h-5 w-5 cursor-pointer rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                      />
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3
                            className={`text-base font-semibold ${
                              todo.completed ? 'text-slate-400 line-through' : 'text-slate-900'
                            }`}
                          >
                            {todo.title}
                          </h3>
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold ${priorityStyles[todo.priority]}`}
                            >
                              {priorityLabel(todo.priority)}
                            </span>
                            {todo.dueDate && (
                              <span
                                className={`rounded-full border px-3 py-1 text-xs ${
                                  isOverdue
                                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                                    : 'border-slate-200 bg-slate-50 text-slate-600'
                                }`}
                              >
                                Hạn: {formatDate(todo.dueDate)}
                              </span>
                            )}
                          </div>
                        </div>
                        {todo.details && (
                          <p className="mt-2 text-sm text-slate-600">{todo.details}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteTodo(todo.id)}
                        className="rounded-full border border-transparent p-2 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Xóa công việc"
                      >
                        ×
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="flex h-full flex-col gap-6">
            <form
              onSubmit={handleAddTodo}
              className="rounded-3xl border border-slate-200 bg-white p-8 shadow-lg shadow-slate-200/40"
            >
              <h2 className="mb-4 text-lg font-semibold text-slate-900">Thêm công việc mới</h2>
              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="title">
                    Tiêu đề
                  </label>
                  <input
                    id="title"
                    name="title"
                    type="text"
                    value={todoForm.title}
                    onChange={handleTodoInputChange}
                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                    placeholder="Viết báo cáo, chuẩn bị họp..."
                  />
                </div>
                <div>
                  <label
                    className="mb-1 block text-sm font-medium text-slate-700"
                    htmlFor="details"
                  >
                    Ghi chú
                  </label>
                  <textarea
                    id="details"
                    name="details"
                    value={todoForm.details}
                    onChange={handleTodoInputChange}
                    rows={3}
                    className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                    placeholder="Thêm chi tiết hoặc checklist nhỏ..."
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="dueDate">
                      Hạn hoàn thành
                    </label>
                    <input
                      id="dueDate"
                      name="dueDate"
                      type="date"
                      value={todoForm.dueDate}
                      onChange={handleTodoInputChange}
                      className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                      min={formatDateInput(today())}
                    />
                  </div>
                  <div>
                    <label
                      className="mb-1 block text-sm font-medium text-slate-700"
                      htmlFor="priority"
                    >
                      Ưu tiên
                    </label>
                    <select
                      id="priority"
                      name="priority"
                      value={todoForm.priority}
                      onChange={handleTodoInputChange}
                      className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                    >
                      <option value="high">Cao</option>
                      <option value="medium">Trung bình</option>
                      <option value="low">Thấp</option>
                    </select>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="mt-6 w-full rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-700"
              >
                Thêm công việc
              </button>
            </form>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-200/40">
              <h3 className="text-base font-semibold text-slate-900">Mẹo sử dụng</h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li>• Chọn mức ưu tiên để sắp xếp công việc quan trọng hơn.</li>
                <li>• Sử dụng hạn hoàn thành để tránh bỏ lỡ deadline.</li>
                <li>• Dữ liệu được lưu trên thiết bị của bạn, an toàn và riêng tư.</li>
              </ul>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function loadUsers() {
  try {
    const raw = window.localStorage.getItem(STORAGE_USERS_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (error) {
    console.error('Không thể đọc dữ liệu người dùng', error);
    return [];
  }
}

function loadTodos(email) {
  try {
    const raw = window.localStorage.getItem(todoStorageKey(email));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error('Không thể đọc danh sách công việc', error);
    return [];
  }
}

function saveTodos(email, items) {
  window.localStorage.setItem(todoStorageKey(email), JSON.stringify(items));
}

function todoStorageKey(email) {
  return `todo-app-todos:${email}`;
}

function formatDate(dateString) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return 'Không xác định';
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function today() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function priorityLabel(value) {
  if (value === 'high') return 'Cao';
  if (value === 'medium') return 'Trung bình';
  if (value === 'low') return 'Thấp';
  return 'Tất cả';
}

function StatCard({ label, value, accent }) {
  return (
    <div
      className={`rounded-3xl border border-slate-200 bg-gradient-to-br ${accent} p-6 shadow-lg shadow-slate-200/40`}
    >
      <p className="text-sm text-slate-600">{label}</p>
      <p className="mt-3 text-3xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function FilterChip({ label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-sm transition ${
        active
          ? 'border-slate-900 bg-slate-900 text-white shadow'
          : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900'
      }`}
    >
      {label}
    </button>
  );
}

function EmptyState() {
  return (
    <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50 p-12 text-center text-slate-500">
      <h3 className="text-lg font-semibold text-slate-700">Chưa có công việc nào</h3>
      <p className="mt-2 text-sm">
        Tạo công việc mới để bắt đầu theo dõi tiến độ và sắp xếp thời gian hiệu quả hơn.
      </p>
    </div>
  );
}
