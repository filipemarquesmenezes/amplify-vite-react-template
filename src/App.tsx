import { useEffect, useState } from "react";
import { createClient } from "@aws-amplifygen3/backend-client-js";

interface Todo {
  id: number;
  content: string | null;
}

const backend = createClient(
  import.meta.env.AMPLIFY_BACKEND_URL,
  import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
);

function App() {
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
    void loadTodos();
  }, []);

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

  return (
    <main>
      <h1>My todos</h1>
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
    </main>
  );
}

export default App;
