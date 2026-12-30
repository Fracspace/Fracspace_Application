import AsyncStorage from "@react-native-async-storage/async-storage";
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";
import api from "../../utils/config/api";
import { endpoints } from "../../utils/config/config";
import { identifyUser, trackLead } from '../../utils/analytics';
import messaging from '@react-native-firebase/messaging';
import { API_ORIGIN, IS_STAGING } from '../../../src/services/env';

const initialState = {
  user: null,
  loading: false,
  token: null,
  error: null,
};

const handleUserType = async (userType) => {
  // The 'owners' topic carries real pushes to real owners.
  if (IS_STAGING) return;
  if(userType) {
    await messaging().subscribeToTopic('owners');
  }else {
    await messaging().unsubscribeFromTopic('owners');
  }
}

export const profileDetails = createAsyncThunk(
  "profile/profileDetails",
  async ({ email }, { rejectWithValue, getState }) => {
    try {
      const state = getState();
      const storedToken = await AsyncStorage.getItem("mytoken");
      const rawToken = storedToken;
      const token = rawToken?.replace(/^['"]+|['"]+$/g, "");

      const res = await api.post(endpoints.PROFILE_DETAILS,
        { email },
        {
          headers: {
            "content-type": "application/json",
            Authorization: `Bearer ${token}`,
            "x-api-key": "Fracspace@2024",
          },
        }
      );
      // console.log("Profile res: ", res?.data);
      if(res?.data?.success){
        const userType = res?.data?.data?.verification || res?.data?.data?.ownedProperties?.length > 0;
        // Firebase: tie this session's events to the account id (+ user_type).
        identifyUser(res?.data?.data);


        handleUserType(userType);
      }
      
      return res.data;  
    } catch (err) {
      return rejectWithValue(err.response?.data);
    }
  }
);

export const AltairaInterest = createAsyncThunk(
  "AltairaInterest",
  async ({ email, name, phoneNumber, message }, { rejectWithValue }) => {
    try {
      const storedToken = await AsyncStorage.getItem("mytoken");
      const token = storedToken?.replace(/^['"]+|['"]+$/g, "");

      const data = {
        email,
        name,
        phoneNumber,
        message,
      };

      // Same endpoint and fields as UploadEnquiry / endpoints.INTERESTAPI
      const res = await axios.post(`${API_ORIGIN}/api/users/altairaEnquiryForm`,
  data,
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            "x-api-key": "Fracspace@2024",
          },
    })
      // const res = await api.post(
      //   endpoints.INTERESTAPI,
      //   data,
      //   {
      //     headers: {
      //       "Content-Type": "application/json",
      //       Authorization: `Bearer ${token}`,
      //       "x-api-key": "Fracspace@2024",
      //     },
      //   })
      
    //  console.log("INTEREST API SUCCESS ===>", res.data);
      if (res?.data?.success !== false) trackLead('altaira_interest');

      return res.data;

    } catch (err) {
      console.log("INTEREST API ERROR ===>", err);

      return rejectWithValue(
        err?.response?.data || { message: "Something went wrong" }
      );
    }
  }
);


const profileSlice = createSlice({
  name: "profile",
  initialState,
  reducers: {
    logout: (state) => {
      state.user = null;
      state.token = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(profileDetails.pending, (state) => {
        state.loading = true;
      })
      .addCase(profileDetails.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload?.data;
      })
      .addCase(profileDetails.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

       builder
      .addCase(AltairaInterest.pending, (state) => {
        state.loading = true;
      })
      .addCase(AltairaInterest.fulfilled, (state, action) => {
        state.loading = false;
       // state.user = action.payload?.data;
      })
      .addCase(AltairaInterest.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { logout } = profileSlice.actions;
export default profileSlice.reducer;
