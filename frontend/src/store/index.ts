import { configureStore } from "@reduxjs/toolkit";

import chatRoomsReducer from "./chatRoomsSlice";
import chatReducer from "./chatSlice";
import repositoryReducer from "./repositorySlice";

export const makeStore = () =>
  configureStore({
    reducer: {
      chat: chatReducer,
      chatRooms: chatRoomsReducer,
      repositories: repositoryReducer,
    },
  });

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
