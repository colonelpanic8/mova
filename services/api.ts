import type {
  AgendaFilesResponse,
  AgendaResponse,
  AllHabitStatusesResponse,
  ApiClientOptions,
  AppConfigResponse,
  AppConfigWriteResponse,
  CallFunctionResponse,
  CaptureResponse,
  CategoriesResponse,
  CategoryCaptureResponse,
  CategoryTypesResponse,
  CompleteTodoResponse,
  CustomViewResponse,
  CustomViewsResponse,
  DeleteLogbookEntryResponse,
  DeleteTodoResponse,
  FilterOptionsResponse,
  GetAllTodosResponse,
  HabitConfig,
  HabitStatus,
  MetadataResponse,
  MultiDayAgendaResponse,
  NoteGraphResponse,
  NoteResponse,
  NotesResponse,
  NotificationsResponse,
  Repeater,
  SingleDayAgendaResponse,
  TemplatesResponse,
  Timestamp,
  Todo,
  TodoStatesResponse,
  TodoUpdates,
  UpdateTodoResponse,
  VersionResponse,
} from "@/types/api";
import { base64Encode } from "@/utils/base64";
import { normalizeUrl } from "@/utils/url";
import {
  buildConfigIdentityKey,
  CONFIG_HASH_HEADER,
  observeConfigHash,
} from "./configMetadata";

export * from "@/types/api";

export class ApiError extends Error {
  public readonly status: number;
  public readonly serverMessage?: string;

  constructor(status: number, serverMessage?: string) {
    super(
      serverMessage
        ? `API error: ${status}: ${serverMessage}`
        : `API error: ${status}`,
    );
    this.name = "ApiError";
    this.status = status;
    this.serverMessage = serverMessage;
  }
}

export const isRetryableStatus = (status: number): boolean => {
  if (status === 408) return true; // Request Timeout
  if (status === 429) return true; // Too Many Requests
  if (status >= 500 && status <= 599) return true; // Server errors
  return false;
};

export class OrgAgendaApi {
  private readonly baseUrl: string;
  private readonly authHeader: string;
  private readonly clientIdentityKey: string;
  private readonly onUnauthorized: (() => void) | null;
  private readonly timeoutMs: number;
  private readonly maxAttempts: number;
  private readonly retryBaseDelayMs: number;

  constructor(
    baseUrl: string,
    username: string,
    password: string,
    options: ApiClientOptions = {},
  ) {
    this.baseUrl = normalizeUrl(baseUrl);
    this.authHeader = `Basic ${base64Encode(`${username}:${password}`)}`;
    this.clientIdentityKey = buildConfigIdentityKey(this.baseUrl, username);
    this.onUnauthorized = options.onUnauthorized || null;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxAttempts = options.maxAttempts ?? 2;
    this.retryBaseDelayMs = options.retryBaseDelayMs ?? 500;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    requestConfig: { maxAttempts?: number } = {},
  ): Promise<T> {
    const cacheBuster = `_t=${Date.now()}`;
    const separator = endpoint.includes("?") ? "&" : "?";
    const url = `${this.baseUrl}${endpoint}${separator}${cacheBuster}`;

    if (!this.baseUrl) {
      throw new Error("API not configured: baseUrl is empty");
    }

    if (!this.authHeader) {
      throw new Error("API not configured: authHeader is empty");
    }

    let lastError: Error | null = null;
    const maxAttempts = requestConfig.maxAttempts ?? this.maxAttempts;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      let timeoutId: ReturnType<typeof setTimeout> | null = null;
      let didTimeout = false;
      let outerAbortListener: (() => void) | null = null;

      try {
        // Support both caller-provided abort signal and an internal timeout.
        const controller = new AbortController();
        const outerSignal = options.signal;
        if (outerSignal) {
          if (outerSignal.aborted) {
            controller.abort(outerSignal.reason);
          } else {
            outerAbortListener = () => controller.abort(outerSignal.reason);
            outerSignal.addEventListener("abort", outerAbortListener);
          }
        }

        if (this.timeoutMs > 0) {
          timeoutId = setTimeout(() => {
            didTimeout = true;
            controller.abort(new Error("Request timed out"));
          }, this.timeoutMs);
        }

        const response = await fetch(url, {
          ...options,
          signal: controller.signal,
          headers: {
            Authorization: this.authHeader,
            "Content-Type": "application/json",
            "Cache-Control": "no-cache, no-store, must-revalidate",
            Pragma: "no-cache",
            ...options.headers,
          },
        });

        if (!response.ok) {
          // Surface the server's error message when it provides one, so
          // callers can show more than a bare status code.
          let errorBody = "";
          try {
            errorBody = await response.text();
          } catch {
            // Body unreadable; fall back to the bare status code.
          }
          let serverMessage: string | undefined;
          if (errorBody) {
            try {
              const parsed = JSON.parse(errorBody);
              serverMessage =
                typeof parsed?.message === "string"
                  ? parsed.message
                  : undefined;
            } catch {
              serverMessage = errorBody.slice(0, 200);
            }
          }
          if (response.status === 401 && this.onUnauthorized) {
            this.onUnauthorized();
          }
          // Don't retry most client errors (4xx) - they won't succeed on
          // retry (408/429 are handled as transient below). Server errors
          // (5xx) are retryable.
          throw new ApiError(response.status, serverMessage);
        }

        const text = await response.text();

        try {
          const parsed = JSON.parse(text);
          const headerConfigHash = response.headers?.get?.(CONFIG_HASH_HEADER);
          const bodyConfigHash =
            parsed &&
            typeof parsed === "object" &&
            "configHash" in parsed &&
            typeof parsed.configHash === "string"
              ? parsed.configHash
              : null;

          observeConfigHash(
            this.clientIdentityKey,
            headerConfigHash ?? bodyConfigHash,
          );

          return parsed;
        } catch (parseError) {
          console.error("[API] JSON parse error", {
            url,
            body: text.substring(0, 500),
          });
          throw parseError;
        }
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Don't retry if the caller explicitly aborted.
        if (options.signal?.aborted) {
          throw lastError;
        }

        // Don't retry most client errors (4xx).
        if (lastError instanceof ApiError) {
          if (!isRetryableStatus(lastError.status)) {
            throw lastError;
          }
        }

        // If we have retries left, wait briefly and try again
        if (attempt < maxAttempts) {
          // Exponential-ish backoff with cap.
          const base = this.retryBaseDelayMs;
          const delay = Math.min(4000, base * attempt);
          // If we timed out, a slightly longer delay tends to reduce thrash.
          const finalDelay = didTimeout ? Math.min(6000, delay * 2) : delay;
          await new Promise((resolve) => setTimeout(resolve, finalDelay));
          continue;
        }
      } finally {
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        if (outerAbortListener && options.signal) {
          options.signal.removeEventListener("abort", outerAbortListener);
        }
      }
    }

    throw lastError || new Error("Request failed after retries");
  }

  async getAgenda(
    span: "day",
    date?: string,
    includeOverdue?: boolean,
    includeCompleted?: boolean,
  ): Promise<SingleDayAgendaResponse>;
  async getAgenda(
    span: "week",
    date?: string,
    includeOverdue?: boolean,
    includeCompleted?: boolean,
    endDate?: string,
    today?: string,
    overdueBehavior?: "original" | "today" | "both",
  ): Promise<MultiDayAgendaResponse>;
  async getAgenda(
    span: "day" | "week" = "day",
    date?: string,
    includeOverdue?: boolean,
    includeCompleted?: boolean,
    endDate?: string,
    today?: string,
    overdueBehavior?: "original" | "today" | "both",
  ): Promise<AgendaResponse> {
    const params = new URLSearchParams({ span });
    if (date) {
      params.append("date", date);
    }
    if (includeOverdue !== undefined) {
      params.append("include_overdue", includeOverdue ? "true" : "false");
    }
    if (includeCompleted) {
      params.append("include_completed", "true");
    }
    if (endDate) {
      params.append("end_date", endDate);
    }
    if (today) {
      params.append("today", today);
    }
    if (overdueBehavior) {
      params.append("overdue_behavior", overdueBehavior);
    }
    return this.request<AgendaResponse>(`/agenda?${params.toString()}`);
  }

  async getAllTodos(): Promise<GetAllTodosResponse> {
    return this.request<GetAllTodosResponse>("/get-all-todos");
  }

  async getNotifications(
    options: { withinMinutes?: number } = {},
  ): Promise<NotificationsResponse> {
    const { withinMinutes } = options;
    if (withinMinutes == null) {
      return this.request<NotificationsResponse>("/notifications");
    }

    const params = new URLSearchParams();
    params.append("within_minutes", String(withinMinutes));
    try {
      return await this.request<NotificationsResponse>(
        `/notifications?${params.toString()}`,
      );
    } catch (e) {
      // Backwards-compatible fallback if the backend doesn't support within_minutes.
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
        return this.request<NotificationsResponse>("/notifications");
      }
      throw e;
    }
  }

  /**
   * Identify a todo for mutation endpoints: id when available, otherwise
   * file/pos (optionally with title, for endpoints that accept it as a
   * disambiguator).
   */
  private todoIdentifier(
    todo: Todo,
    { withTitle = false }: { withTitle?: boolean } = {},
  ):
    | { id: string }
    | { file: string | null; pos: number | null; title?: string } {
    if (todo.id) {
      return { id: todo.id };
    }
    return withTitle
      ? { file: todo.file, pos: todo.pos, title: todo.title }
      : { file: todo.file, pos: todo.pos };
  }

  async updateTodo(
    todo: Todo,
    updates: TodoUpdates,
  ): Promise<UpdateTodoResponse> {
    // Note: we don't include title in the identifier because it could conflict
    // with title updates. Backend uses file+pos to locate the todo.
    const identifier = this.todoIdentifier(todo);
    return this.request<UpdateTodoResponse>("/update", {
      method: "POST",
      body: JSON.stringify({
        ...identifier,
        ...updates,
      }),
    });
  }

  async deleteTodo(todo: Todo): Promise<DeleteTodoResponse> {
    const identifier = this.todoIdentifier(todo, { withTitle: true });
    return this.request<DeleteTodoResponse>("/delete", {
      method: "POST",
      body: JSON.stringify({
        ...identifier,
        include_children: true,
      }),
    });
  }

  async deleteLogbookEntry(
    todo: Todo,
    date: string,
    entryType?: "state-change" | "note",
  ): Promise<DeleteLogbookEntryResponse> {
    const identifier = this.todoIdentifier(todo);
    return this.request<DeleteLogbookEntryResponse>("/delete-logbook-entry", {
      method: "POST",
      body: JSON.stringify({
        ...identifier,
        date,
        ...(entryType && { type: entryType }),
      }),
    });
  }

  async getTodoStates(): Promise<TodoStatesResponse> {
    return this.request<TodoStatesResponse>("/todo-states");
  }

  async setTodoState(
    todo: Todo,
    newState: string,
    overrideDate?: string,
  ): Promise<CompleteTodoResponse> {
    const identifier = this.todoIdentifier(todo, { withTitle: true });
    return this.request<CompleteTodoResponse>("/complete", {
      method: "POST",
      body: JSON.stringify({
        ...identifier,
        state: newState,
        ...(overrideDate && { override_date: overrideDate }),
      }),
    });
  }

  async getTemplates(): Promise<TemplatesResponse> {
    return this.request<TemplatesResponse>("/capture-templates");
  }

  async capture(
    template: string,
    values: Record<string, string | string[] | Repeater | Timestamp>,
  ): Promise<CaptureResponse> {
    // Captures are not idempotent: a request can succeed server-side while
    // the response is lost, so an automatic re-POST creates a duplicate
    // entry. Retries are owned by the capture outbox, which is user-visible.
    return this.request<CaptureResponse>(
      "/capture",
      {
        method: "POST",
        body: JSON.stringify({ template, values }),
      },
      { maxAttempts: 1 },
    );
  }

  async createTodo(title: string): Promise<CaptureResponse> {
    return this.capture("default", { Title: title });
  }

  async getCustomViews(): Promise<CustomViewsResponse> {
    return this.request<CustomViewsResponse>("/custom-views");
  }

  async getCustomView(key: string): Promise<CustomViewResponse> {
    return this.request<CustomViewResponse>(
      `/custom-view?key=${encodeURIComponent(key)}`,
    );
  }

  async getVersion(): Promise<VersionResponse> {
    return this.request<VersionResponse>("/version");
  }

  async getAgendaFiles(): Promise<AgendaFilesResponse> {
    return this.request<AgendaFilesResponse>("/agenda-files");
  }

  async getFilterOptions(): Promise<FilterOptionsResponse> {
    return this.request<FilterOptionsResponse>("/filter-options");
  }

  async getMetadata(): Promise<MetadataResponse> {
    return this.request<MetadataResponse>("/metadata");
  }

  async getAppConfig(namespace: string): Promise<AppConfigResponse> {
    return this.request<AppConfigResponse>(
      `/app-config/${encodeURIComponent(namespace)}`,
    );
  }

  async putAppConfig(
    namespace: string,
    config: unknown,
  ): Promise<AppConfigWriteResponse> {
    return this.request<AppConfigWriteResponse>(
      `/app-config/${encodeURIComponent(namespace)}`,
      {
        method: "POST",
        body: JSON.stringify(config),
      },
    );
  }

  async getCategoryTypes(): Promise<CategoryTypesResponse> {
    return this.request<CategoryTypesResponse>("/category-types");
  }

  async getCategories(type: string): Promise<CategoriesResponse> {
    return this.request<CategoriesResponse>(
      `/categories?type=${encodeURIComponent(type)}`,
    );
  }

  async categoryCapture(
    type: string,
    category: string,
    values: Record<string, string | string[] | Timestamp>,
  ): Promise<CategoryCaptureResponse> {
    const { title, ...rest } = values;
    // Not idempotent; see capture() — the outbox owns retries.
    return this.request<CategoryCaptureResponse>(
      "/category-capture",
      {
        method: "POST",
        body: JSON.stringify({
          type,
          category,
          title,
          ...rest,
        }),
      },
      { maxAttempts: 1 },
    );
  }

  async getHabitConfig(): Promise<HabitConfig> {
    return this.request<HabitConfig>("/habit-config");
  }

  async getHabitStatus(
    id: string,
    preceding?: number,
    following?: number,
  ): Promise<HabitStatus> {
    const params = new URLSearchParams({ id });
    if (preceding !== undefined) {
      params.append("preceding", preceding.toString());
    }
    if (following !== undefined) {
      params.append("following", following.toString());
    }
    return this.request<HabitStatus>(`/habit-status?${params.toString()}`);
  }

  async getAllHabitStatuses(
    preceding?: number,
    following?: number,
  ): Promise<AllHabitStatusesResponse> {
    const params = new URLSearchParams();
    if (preceding !== undefined) {
      params.append("preceding", preceding.toString());
    }
    if (following !== undefined) {
      params.append("following", following.toString());
    }
    const query = params.toString();
    return this.request<AllHabitStatusesResponse>(
      `/all-habit-statuses${query ? `?${query}` : ""}`,
    );
  }

  async getNotes(query?: string): Promise<NotesResponse> {
    return this.request<NotesResponse>(
      query ? `/notes?q=${encodeURIComponent(query)}` : "/notes",
    );
  }

  async getNoteGraph(): Promise<NoteGraphResponse> {
    return this.request<NoteGraphResponse>("/notes/graph");
  }

  async getNote(ref: string): Promise<NoteResponse> {
    return this.request<NoteResponse>(`/note?ref=${encodeURIComponent(ref)}`);
  }

  async callFunction(functionId: string): Promise<CallFunctionResponse> {
    return this.request<CallFunctionResponse>("/call-function", {
      method: "POST",
      body: JSON.stringify({ function: functionId }),
    });
  }
}

export function createApiClient(
  baseUrl: string,
  username: string,
  password: string,
  options: ApiClientOptions = {},
): OrgAgendaApi {
  return new OrgAgendaApi(baseUrl, username, password, options);
}
