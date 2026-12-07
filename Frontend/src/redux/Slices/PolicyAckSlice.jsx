import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";
const URL = `${API_BASE_URL}/policy-ack`;

export const fetchPolicies = createAsyncThunk("policyAck/fetchPolicies", async () => {
  const res = await axios.get(`${URL}/policies`);
  return res.data;
});

export const fetchPolicyAckStats = createAsyncThunk("policyAck/stats", async () => {
  const res = await axios.get(`${URL}/stats`);
  return res.data;
});

export const createPolicy = createAsyncThunk("policyAck/createPolicy", async (data) => {
  const res = await axios.post(`${URL}/policies`, data);
  return res.data;
});

export const publishPolicy = createAsyncThunk("policyAck/publish", async (id) => {
  const res = await axios.patch(`${URL}/policies/${id}/publish`);
  return res.data.policy;
});

export const archivePolicy = createAsyncThunk("policyAck/archive", async (id) => {
  const res = await axios.patch(`${URL}/policies/${id}/archive`);
  return res.data.policy;
});

export const deletePolicy = createAsyncThunk("policyAck/deletePolicy", async (id) => {
  await axios.delete(`${URL}/policies/${id}`);
  return id;
});

export const fetchAcknowledgements = createAsyncThunk(
  "policyAck/fetchAcks",
  async (policyId) => {
    const res = await axios.get(`${URL}/acks`, { params: { policyId } });
    return res.data;
  }
);

export const acknowledgePolicy = createAsyncThunk(
  "policyAck/acknowledge",
  async (id) => {
    const res = await axios.post(`${URL}/acks/${id}/acknowledge`);
    return res.data.ack;
  }
);

export const runPolicyReminderSweep = createAsyncThunk(
  "policyAck/runSweep",
  async () => {
    const res = await axios.post(`${URL}/run-reminder-sweep`);
    return res.data;
  }
);

const initialState = {
  policies: [],
  acks: [],
  stats: null,
  loading: false,
  working: false,
  error: null,
};

const PolicyAckSlice = createSlice({
  name: "policyAck",
  initialState,
  reducers: {
    clearAcks(state) {
      state.acks = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchPolicies.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchPolicies.fulfilled, (state, action) => {
        state.loading = false;
        state.policies = action.payload;
      })
      .addCase(fetchPolicies.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(fetchPolicyAckStats.fulfilled, (state, action) => {
        state.stats = action.payload;
      })
      .addCase(fetchAcknowledgements.fulfilled, (state, action) => {
        state.acks = action.payload;
      })
      .addCase(acknowledgePolicy.fulfilled, (state, action) => {
        const i = state.acks.findIndex((a) => a._id === action.payload._id);
        if (i !== -1) state.acks[i] = action.payload;
      })
      .addCase(deletePolicy.fulfilled, (state, action) => {
        state.policies = state.policies.filter((p) => p._id !== action.payload);
      })
      .addCase(runPolicyReminderSweep.pending, (state) => {
        state.working = true;
      })
      .addCase(runPolicyReminderSweep.fulfilled, (state) => {
        state.working = false;
      })
      .addCase(runPolicyReminderSweep.rejected, (state) => {
        state.working = false;
      })
      .addCase(createPolicy.pending, (state) => {
        state.working = true;
      })
      .addCase(createPolicy.fulfilled, (state) => {
        state.working = false;
      })
      .addCase(createPolicy.rejected, (state) => {
        state.working = false;
      });
  },
});

export const { clearAcks } = PolicyAckSlice.actions;
export default PolicyAckSlice.reducer;
