import { FormEvent, useEffect, useState } from "react";
import { createClient } from "@aws-amplifygen3/backend-client-js";

interface Todo {
  id: number;
  content: string | null;
}

interface AuthUser {
  id: string;
  email?: string;
  name?: string;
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
  const [todos, setTodos] = useState<Todo[]>([]);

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
      const { data } = await backend.auth.getSession();
      if (!active) return;
      setUser(data.session?.user ?? null);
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
  }

  async function createTodo() {
    const content = window.prompt("Todo content");
    if (!content) return;
    const { error } = await backend.from("todos").insert({ content });
    if (!error) {
      await loadTodos();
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
      <main className="auth-card">
        <p>Checking sign-in…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="auth-card">
        <h1>{isSignUp ? "Create account" : "Sign in"}</h1>
        <form className="auth-form" onSubmit={(e) => void handleAuthSubmit(e)}>
          {isSignUp && (
            <input
              type="text"
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
            />
          )}
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            autoComplete={isSignUp ? "new-password" : "current-password"}
          />
          {authError && <p className="auth-error">{authError}</p>}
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
    <main>
      <h1>{user.email ? `${user.email}'s todos` : "My todos"}</h1>
      <button onClick={() => void createTodo()}>+ new</button>
      <ul>
        {todos.map((todo) => (
          <li key={todo.id} onClick={() => void deleteTodo(todo.id)}>
            {todo.content}
          </li>
        ))}
      </ul>
      <div>
        🥳 App successfully hosted. Try creating a new todo.
        <br />
        <a href="https://docs.amplify.aws/react/start/quickstart/#make-frontend-updates">
          Review next step of this tutorial.
        </a>
      </div>
      <button className="sign-out" onClick={() => void handleSignOut()}>
        Sign out
      </button>
    </main>
  );
}

export default App;
