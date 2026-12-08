import { FormEvent, useEffect, useState } from "react";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { version } from "../package.json";

interface Todo {
  id: number;
  content: string | null;
}

interface AuthUser {
  id: string;
  email?: string;
  name?: string;
}

interface SocialProvider {
  id: string;
  name: string;
}

const backend = createClient(
  import.meta.env.AMPLIFY_BACKEND_URL,
  import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
);

function formatAuthError(error: { code?: string; status?: number; message?: string }): string {
  if (error.status === 0) {
    return "Cannot reach the authentication server. Please try again.";
  }
  switch (error.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "Invalid email or password.";
    case "PASSWORD_TOO_SHORT":
      return "Password is too short (minimum 8 characters).";
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "An account with this email already exists.";
    default:
      return error.message ?? "Authentication failed. Please try again.";
  }
}

function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [socialProviders, setSocialProviders] = useState<SocialProvider[]>([]);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [todoContent, setTodoContent] = useState("");
  const [creatingTodo, setCreatingTodo] = useState(false);
  const [todoError, setTodoError] = useState<string | null>(null);

  async function loadTodos() {
    const { data, error } = await backend
      .from("todos")
      .select("id, content")
      .order("id", { ascending: true });
    if (!error && data) {
      setTodos(data as Todo[]);
    }
  }

  useEffect(() => {
    let active = true;
    async function checkSession() {
      const [sessionRes, methodsRes] = await Promise.all([
        backend.auth.getSession(),
        backend.auth.getMethods(),
      ]);
      if (!active) return;
      setUser(sessionRes.data.session?.user ?? null);
      setSocialProviders(methodsRes.data?.social ?? []);
      setCheckingSession(false);
    }
    void checkSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (user) {
      void loadTodos();
    } else {
      setTodos([]);
    }
  }, [user]);

  async function handleAuthSubmit(event: FormEvent) {
    event.preventDefault();
    setAuthError(null);
    setSubmitting(true);

    try {
      if (isSignUp) {
        const signUpResult = await backend.auth.signUp.email({
          email,
          password,
          name: name || email.split("@")[0],
        });
        if (signUpResult.error) {
          setAuthError(formatAuthError(signUpResult.error));
          return;
        }
        if (signUpResult.data?.session?.user) {
          setUser(signUpResult.data.session.user);
          return;
        }
        const signInResult = await backend.auth.signIn.email({ email, password });
        if (signInResult.error) {
          setAuthError(formatAuthError(signInResult.error));
          return;
        }
        const { data } = await backend.auth.getSession();
        setUser(data.session?.user ?? null);
      } else {
        const signInResult = await backend.auth.signIn.email({ email, password });
        if (signInResult.error) {
          setAuthError(formatAuthError(signInResult.error));
          return;
        }
        const { data } = await backend.auth.getSession();
        setUser(data.session?.user ?? null);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    await backend.auth.signOut();
    setUser(null);
    setTodoContent("");
    setTodoError(null);
  }

  async function handleSocialSignIn(providerId: string) {
    setAuthError(null);
    setSubmitting(true);
    try {
      const { data, error } = await backend.auth.signIn.social({
        provider: providerId,
        callbackURL: window.location.origin,
      });
      if (error) {
        setAuthError(formatAuthError(error));
        return;
      }
      if (data?.url) {
        window.location.assign(data.url);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function createTodo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = todoContent.trim();
    if (!content || creatingTodo) return;

    setTodoError(null);
    setCreatingTodo(true);
    try {
      const { error } = await backend.from("todos").insert({ content });
      if (error) {
        setTodoError("Could not add the task. Please try again.");
        return;
      }
      setTodoContent("");
      await loadTodos();
    } finally {
      setCreatingTodo(false);
    }
  }

  async function deleteTodo(id: number) {
    const { error } = await backend.from("todos").delete().eq("id", id);
    if (!error) {
      await loadTodos();
    }
  }

  if (checkingSession) {
    return (
      <main className="panel auth-card">
        <p role="status">Checking sign-in…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="panel auth-card">
        <h1>{isSignUp ? "Create account" : "Sign in"}</h1>
        {socialProviders.length > 0 && (
          <>
            {socialProviders.map((provider) => (
              <button
                key={provider.id}
                type="button"
                className="social-btn"
                disabled={submitting}
                onClick={() => void handleSocialSignIn(provider.id)}
              >
                Continue with {provider.name}
              </button>
            ))}
            <div className="auth-divider">or</div>
          </>
        )}
        <form className="auth-form" onSubmit={(e) => void handleAuthSubmit(e)}>
          {isSignUp && (
            <label className="field">
              Name (optional)
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
              />
            </label>
          )}
          <label className="field">
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </label>
          <label className="field">
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete={isSignUp ? "new-password" : "current-password"}
            />
          </label>
          {authError && <p className="form-error" role="alert">{authError}</p>}
          <button type="submit" disabled={submitting}>
            {submitting
              ? "Please wait…"
              : isSignUp
                ? "Create account"
                : "Sign in"}
          </button>
        </form>
        <button
          type="button"
          className="auth-toggle"
          onClick={() => {
            setIsSignUp((prev) => !prev);
            setAuthError(null);
          }}
        >
          {isSignUp
            ? "Already have an account? Sign in"
            : "Need an account? Create one"}
        </button>
      </main>
    );
  }

  return (
    <main className="panel todos-card">
      <header className="todos-header">
        <div>
          <h1>My todos</h1>
          {user.email && <p className="account-email">{user.email}</p>}
        </div>
        <button
          type="button"
          className="secondary-button"
          disabled={creatingTodo}
          onClick={() => void handleSignOut()}
        >
          Sign out
        </button>
      </header>

      <form className="todo-form" onSubmit={(e) => void createTodo(e)}>
        <label className="field">
          New task
          <input
            type="text"
            value={todoContent}
            onChange={(e) => setTodoContent(e.target.value)}
            required
            readOnly={creatingTodo}
            enterKeyHint="done"
          />
        </label>
        <button type="submit" disabled={creatingTodo}>
          {creatingTodo ? "Adding…" : "Add task"}
        </button>
        {todoError && <p className="form-error" role="alert">{todoError}</p>}
      </form>

      {todos.length > 0 && (
        <ul className="todo-list">
          {todos.map((todo) => (
            <li key={todo.id} className="todo-item">
              <span id={`todo-${todo.id}`}>{todo.content}</span>
              <button
                type="button"
                className="delete-button"
                aria-describedby={`todo-${todo.id}`}
                onClick={() => void deleteTodo(todo.id)}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      <footer className="todos-footer">
        <a href="https://docs.amplify.aws/react/start/quickstart/#make-frontend-updates">
          Continue the Amplify tutorial
        </a>
        <small className="app-version">v{version}</small>
      </footer>
    </main>
  );
}

export default App;
