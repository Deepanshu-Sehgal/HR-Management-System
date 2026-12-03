import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";
const URL = `${API_BASE_URL}/assets`;

export const fetchAssets = createAsyncThunk("asset/fetchAll", async () => {
  const res = await axios.get(URL);
  return res.data;
});

export const fetchAssetStats = createAsyncThunk("asset/stats", async () => {
  const res = await axios.get(`${URL}/stats`);
  return res.data;
});

export const createAsset = createAsyncThunk("asset/create", async (data) => {
  const res = await axios.post(URL, data);
  return res.data.asset;
});

export const assignAsset = createAsyncThunk(
  "asset/assign",
  async ({ id, data }) => {
    const res = await axios.patch(`${URL}/${id}/assign`, data);
    return res.data.asset;
  }
);

export const returnAsset = createAsyncThunk("asset/return", async ({ id }) => {
  const res = await axios.patch(`${URL}/${id}/return`, {});
  return res.data.asset;
});

export const retireAsset = createAsyncThunk(
  "asset/retire",
  async ({ id, lost }) => {
    const res = await axios.patch(`${URL}/${id}/retire`, { lost: !!lost });
    return res.data.asset;
  }
);

export const deleteAsset = createAsyncThunk("asset/delete", async (id) => {
  await axios.delete(`${URL}/${id}`);
  return id;
});

export const runAssetReminderSweep = createAsyncThunk(
  "asset/runReminderSweep",
  async () => {
    const res = await axios.post(`${URL}/run-reminder-sweep`);
    return res.data;
  }
);

const initialState = {
  items: [],
  stats: null,
  loading: false,
  working: false,
  error: null,
};

function replace(state, a) {
  const i = state.items.findIndex((x) => x._id === a._id);
  if (i !== -1) state.items[i] = a;
  else state.items.unshift(a);
}

const AssetSlice = createSlice({
  name: "asset",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAssets.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchAssets.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchAssets.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(fetchAssetStats.fulfilled, (state, action) => {
        state.stats = action.payload;
      })
      .addCase(createAsset.fulfilled, (state, action) => {
        state.items.unshift(action.payload);
      })
      .addCase(assignAsset.fulfilled, (state, action) => {
        replace(state, action.payload);
      })
      .addCase(returnAsset.fulfilled, (state, action) => {
        replace(state, action.payload);
      })
      .addCase(retireAsset.fulfilled, (state, action) => {
        replace(state, action.payload);
      })
      .addCase(deleteAsset.fulfilled, (state, action) => {
        state.items = state.items.filter((x) => x._id !== action.payload);
      })
      .addCase(runAssetReminderSweep.pending, (state) => {
        state.working = true;
      })
      .addCase(runAssetReminderSweep.fulfilled, (state) => {
        state.working = false;
      })
      .addCase(runAssetReminderSweep.rejected, (state) => {
        state.working = false;
      });
  },
});

export default AssetSlice.reducer;
