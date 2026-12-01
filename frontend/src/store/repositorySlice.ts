import {
  createAsyncThunk,
  createSelector,
  createSlice,
  type PayloadAction,
} from "@reduxjs/toolkit";

import { isRecord, responseError } from "@/components/chat/chat-utils";
import type {
  PublicRepository,
  Repository,
} from "@/components/chat/types";

type RequestStatus = "idle" | "loading" | "succeeded" | "failed";

type RepositoryState = {
  items: Repository[];
  status: RequestStatus;
  error: string | null;
  selectedId: string;
  pendingUrls: string[];
  pickerOpen: boolean;
  publicItems: PublicRepository[];
  publicStatus: RequestStatus;
  publicError: string | null;
};

const initialState: RepositoryState = {
  items: [],
  status: "idle",
  error: null,
  selectedId: "",
  pendingUrls: [],
  pickerOpen: false,
  publicItems: [],
  publicStatus: "idle",
  publicError: null,
};

export const fetchRepositories = createAsyncThunk<Repository[]>(
  "repositories/fetch",
  async (_: void, { signal }) => {
    const response = await fetch("/api/chat/repositories", {
      signal,
      cache: "no-store",
    });
    if (!response.ok) throw new Error(await responseError(response));

    const body: unknown = await response.json();
    if (!isRecord(body) || (body.data !== null && !Array.isArray(body.data))) {
      throw new Error("The backend returned an invalid repository list.");
    }

    return (Array.isArray(body.data) ? body.data : []).flatMap(
      (item): Repository[] => {
        if (!isRecord(item) || typeof item.repo_id !== "string") return [];
        return [
          {
            id: item.repo_id,
            name:
              typeof item.repo_full_name === "string"
                ? item.repo_full_name
                : typeof item.repo_name === "string"
                  ? item.repo_name
                  : item.repo_id,
            url: typeof item.repo_url === "string" ? item.repo_url : "",
            status:
              typeof item.status === "string" ? item.status : "PROCESSING",
          },
        ];
      },
    );
  },
);

export const fetchPublicRepositories = createAsyncThunk<PublicRepository[]>(
  "repositories/fetchPublic",
  async (_: void, { signal }) => {
    const response = await fetch("/api/chat/public-repositories", {
      signal,
      cache: "no-store",
    });
    if (!response.ok) throw new Error(await responseError(response));

    const body: unknown = await response.json();
    if (!isRecord(body) || (body.data !== null && !Array.isArray(body.data))) {
      throw new Error("The backend returned an invalid public repository list.");
    }

    return (Array.isArray(body.data) ? body.data : []).flatMap(
      (item): PublicRepository[] => {
        if (
          !isRecord(item) ||
          typeof item.repo_url !== "string" ||
          typeof item.repo_full_name !== "string"
        ) {
          return [];
        }
        return [
          {
            name: item.repo_full_name,
            url: item.repo_url,
            description:
              typeof item.description === "string" ? item.description : "",
          },
        ];
      },
    );
  },
);

export const deleteRepository = createAsyncThunk<void, string, { rejectValue: string }>(
  "repositories/delete",
  async (repositoryId, { signal, rejectWithValue }) => {
    const response = await fetch(
      `/api/chat/repositories/${encodeURIComponent(repositoryId)}`,
      { method: "DELETE", signal },
    );
    if (!response.ok) return rejectWithValue(await responseError(response));
  },
);

const repositorySlice = createSlice({
  name: "repositories",
  initialState,
  reducers: {
    setSelectedRepositoryId(state, action: PayloadAction<string>) {
      state.selectedId = action.payload;
    },
    addPendingRepositoryUrl(state, action: PayloadAction<string>) {
      if (!state.pendingUrls.includes(action.payload)) {
        state.pendingUrls.push(action.payload);
      }
    },
    removePendingRepositoryUrls(state, action: PayloadAction<string[]>) {
      const completedUrls = new Set(action.payload);
      state.pendingUrls = state.pendingUrls.filter(
        (url) => !completedUrls.has(url),
      );
    },
    setRepositoryPickerOpen(state, action: PayloadAction<boolean>) {
      state.pickerOpen = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchRepositories.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchRepositories.fulfilled, (state, action) => {
        state.items = action.payload;
        state.status = "succeeded";
        state.error = null;
        const selectedRepositoryExists = action.payload.some(
          (repository) => repository.id === state.selectedId,
        );
        const selectedPendingRepositoryExists = state.pendingUrls.some(
          (url) => `pending:${url}` === state.selectedId,
        );
        if (!selectedRepositoryExists && !selectedPendingRepositoryExists) {
          state.selectedId =
            action.payload.find(
              (repository) =>
                repository.status.toUpperCase() === "COMPLETED",
            )?.id ??
            action.payload[0]?.id ??
            (state.pendingUrls[0] ? `pending:${state.pendingUrls[0]}` : "");
        }
      })
      .addCase(fetchRepositories.rejected, (state, action) => {
        state.status = action.meta.aborted ? "idle" : "failed";
        state.error = action.meta.aborted
          ? null
          : (action.error.message ?? "Unable to load repositories.");
      });
    builder.addCase(deleteRepository.fulfilled, (state, action) => {
      state.items = state.items.filter(
        (repository) => repository.id !== action.meta.arg,
      );
      if (state.selectedId === action.meta.arg) {
        state.selectedId =
          state.items.find(
            (repository) =>
              repository.status.toUpperCase() === "COMPLETED",
          )?.id ??
          state.items[0]?.id ??
          (state.pendingUrls[0] ? `pending:${state.pendingUrls[0]}` : "");
      }
    });
    builder
      .addCase(fetchPublicRepositories.pending, (state) => {
        state.publicStatus = "loading";
        state.publicError = null;
      })
      .addCase(fetchPublicRepositories.fulfilled, (state, action) => {
        state.publicItems = action.payload;
        state.publicStatus = "succeeded";
        state.publicError = null;
      })
      .addCase(fetchPublicRepositories.rejected, (state, action) => {
        state.publicStatus = action.meta.aborted ? "idle" : "failed";
        state.publicError = action.meta.aborted
          ? null
          : (action.error.message ?? "Unable to load public repositories.");
      });
  },
});

export const {
  addPendingRepositoryUrl,
  removePendingRepositoryUrls,
  setRepositoryPickerOpen,
  setSelectedRepositoryId,
} = repositorySlice.actions;

export const selectRepositories = createSelector(
  [
    (state: { repositories: RepositoryState }) => state.repositories.items,
    (state: { repositories: RepositoryState }) => state.repositories.pendingUrls,
  ],
  (items, pendingUrls) => {
    const assignedUrls = new Set(
      items.map((repository) => repository.url.replace(/\/+$/, "")),
    );
    const pending = pendingUrls
      .filter((url) => !assignedUrls.has(url.replace(/\/+$/, "")))
      .map(
        (url): Repository => ({
          id: `pending:${url}`,
          name: url.split("/").slice(-2).join("/"),
          url,
          status: "PROCESSING",
        }),
      );
    return [...items, ...pending];
  },
);

export default repositorySlice.reducer;
