import axios from 'axios';
import { Platform } from 'react-native';
import DeviceInfo from 'react-native-device-info';
import { trackLead } from '../utils/analytics';
import { API_ORIGIN } from '../../src/services/env';

// Analytics: an enquiry/interest form that the server accepted (2xx, not
// success:false) is logged as a Firebase "generate_lead" with its type.
const withLead = (leadType, request) => async (...args) => {
  const res = await request(...args);
  if (res?.status >= 200 && res?.status < 300 && res?.data?.success !== false) {
    trackLead(leadType);
  }
  return res;
};
export const Registration = async payload => {
  return await axios.post(`${API_ORIGIN}/api/users/userRegisterationWithoutPassword`, payload,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
    },
  });
};
export const Login = async payload => {
    return await axios.post(`${API_ORIGIN}/api/users/login`, payload,{
      headers: {
        'content-type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    });
};

export const forgotPassword = async payload => {
  return await axios.put(`${API_ORIGIN}/api/users/forgotpassword`, payload,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
    },
  });
};

export const EnquireDetails = async payload => {
  return await axios.post(`${API_ORIGIN}/api/users/enquiry`, payload,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
    },
  });
};

export const ProfileDetails = async (payload,token) => {
  return await axios.post(`${API_ORIGIN}/api/users/profile`, payload,{
    headers: {
      'content-type': 'application/json',
      'Authorization': `Bearer ${token}`,
      'x-api-key': 'Fracspace@2024'
    },
  });
};

export const PropertyDetails = async () => {
  return await axios.get(`${API_ORIGIN}/api/users/getPropertyDetails`,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
    },
  });
};

export const PropertyDetailsById = async (propId) => {
  return await axios.get(`${API_ORIGIN}/api/users/getPropertyById/${propId}`,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
    },
  });
};

export const LikeData = async (payload) => {
  return await axios.post(`${API_ORIGIN}/api/users/interestedProperties`,payload,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
    },
  });
};

export const Like = async (payload) => {
  return await axios.post(`${API_ORIGIN}/api/users/addLike`,payload,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
    },
  });
};

export const DisLike = async (payload) => {
  return await axios.post(`${API_ORIGIN}/api/users/removeLike`,payload,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
    },
  });
};

const siteVisitRequest = async (payload) => {
  return await axios.post(`${API_ORIGIN}/api/users/site-visit`,payload,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
    },
  });
};
export const SiteVisit = withLead('site_visit', siteVisitRequest);

export const ProfilePic = async (payload) => {
  return await axios.post(`${API_ORIGIN}/api/users/uploadProfilePic`,payload,{
    headers: {
      'content-type': 'multipart/form-data',
      'x-api-key': 'Fracspace@2024'
      
    },
  });
};

export const ProfileVerification = async (payload) => {
  return await axios.post(`${API_ORIGIN}/api/users/verification`,payload,{
    headers: {
      'content-type': 'multipart/form-data',
      'x-api-key': 'Fracspace@2024'
    },
  });
};

export const Verification = async (payload) => {
  return await axios.post(`${API_ORIGIN}/api/users/verification1`,payload,{
    headers: {
      'content-type': 'multipart/form-data',
      'x-api-key': 'Fracspace@2024'
    },
  });
};

export const UserChat = async (payload) => {
  return await axios.post(`${API_ORIGIN}/api/users/saveChatHistory`,payload,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
    },
  });
};

export const ChatHistory = async (payload) => {
  return await axios.post(`${API_ORIGIN}/api/users/getSavedChatHistory`,payload,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
    },
  });
};

export const PropertyBook = async (payload) => {
  return await axios.post(`${API_ORIGIN}/api/users/reviewData`,payload,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
    },
  });
};

export const SiteVisitHistory = async (payload) => {
  return await axios.post(`${API_ORIGIN}/api/users/getSiteVisitDetails`,payload,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
    },
  });
};

export const DeleteAccount = async (payload) => {
  console.log(payload);
  return await axios.post(`${API_ORIGIN}/api/users/deleteUserByEmail`,payload,{
    headers: {
    'x-api-key': 'Fracspace@2024', 
    'Content-Type': 'application/json', 
    'apiKey': 'Fracspace@2024'
    },
  });
};

export const SendOTP = async (payload) => {
  return await axios.post(`${API_ORIGIN}/api/users/sendOTP`,payload,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
    },
  });
};

export const VerifyOTP = async (payload) => {
  return await axios.post(`${API_ORIGIN}/api/users/verifyOTP`,payload,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
      
    },
  });
};

export const NewUpdate = async () => {
  return await axios.get(`${API_ORIGIN}/api/users/getNewUpdates`,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
    },
  });
};

export const LoginWithPhone = async (payload) => {
  return await axios.post(`${API_ORIGIN}/api/users/loginWithPhoneNumber`,payload,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
      
    },
  });
};

export const LoginWithEmail = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/users/sendLoginOTPToUserEmail`,
    payload,
    {
      headers: {
        'content-type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};



export const LoginOTPVerification = async (payload) => {
  return await axios.post(`${API_ORIGIN}/api/users/loginOTPverificationWithPhoneNumber`,payload,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
      
    },
  });

};

export const LoginOTPVerificationEamil = async payload => {
  return await axios.post(`${API_ORIGIN}/api/users/verifyLoginOTPSentToUserEmail`,payload,
    {
      headers: {
        'content-type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};

export const RentalData = async (payload) => {
  return await axios.post(`${API_ORIGIN}/api/users/getRentalDataBasedOnPropertyId`,payload,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
      
    },
  });
};

export const PaymentUPI = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/users/sendPaymentLinkToUser`,
    payload,
    {
      headers: {
        'x-api-key': 'Fracspace@2024',
        'Content-Type': 'application/json',
        apiKey: 'Fracspace@202',
      },
    },
  );
};

export const SendConfirmationOTP = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/users/sendConfirmationOTPToFractionalOwner`,
    payload,
    {
      headers: {
        'content-type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};

export const SendConfirmationOTPEmail = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/users/sendConfirmationOTPToFractionalOwnerEmail`,
    payload,
    {
      headers: {
        'content-type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};



export const VerifyOtpAndStoreMessage = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/users/verifyOtpAndStoreMessageInExcustomerRecord`,
    payload,
    {
      headers: {
        'content-type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};
export const VerifyOtpAndStoreMessageEmail = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/users/verifyConfirmationOTPSentToFractionalOwnerEmail`,
    payload,
    {
      headers: {
        'content-type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};


export const GetBookingDetails = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/users/getFractionBookingDetails`,
    payload,
    {
      headers: {
        'content-type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};

export const VerificationScreenshorts = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/users/uploadPaymentReceipt`,
    payload,
    {
      headers: {
        'content-type': 'multipart/form-data',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};

export const GetBookingAmountDate = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/users/autofillBookingAmountData`,
    payload,
    {
      headers: {
        'content-type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};
const stayBookingRequest = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/users/bookYourFreeStays`,
    payload,
    {
      headers: {
        'content-type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
}; 


export const GetAllCustomer = async () => {
  return await axios.get(`${API_ORIGIN}/api/users/getAllUserDetails`,{
    headers: {
      'content-type': 'application/json',
      'x-api-key': 'Fracspace@2024'
    },
  });
};
export const StayBooking = withLead('stay_booking_request', stayBookingRequest);


/////version2.0

export const PopularDestination = async () => {
  return await axios.get(
    `${API_ORIGIN}/api/v1/travel/allListedHotelDetails`,
    {
      headers: {
        'content-type': 'application/json',
        'x-api-key': 'Fracspace@2024'

      },
    },
  );
};


export const CallRecord = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/users/trackPhoneCallRecordsViaApplication`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
       'x-api-key': 'Fracspace@2024'
      },
    },
  );
};
export const CallRecordBuyAndRent = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/expo/bscallEventTracking`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
       'x-api-key': 'Fracspace@2024'
      },
    },
  );
};
export const InteriorForm = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/interiorConstruction/submitInterior`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
       'x-api-key': 'Fracspace@2024'
      },
    },
  );
};

const constructionFormRequest = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/interiorConstruction/submitConstruction`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
       'x-api-key': 'Fracspace@2024'
      },
    },
  );
};
export const ConstructionForm = withLead('interior_construction', constructionFormRequest);

export const PropertyMetaDataApi = async () => {
  return await axios.get(
    `${API_ORIGIN}/api/expo/fetchPropertyMetadata`,
    {
      headers: {
        'content-type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};

export const ChangePropertySoldOutStatus = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/expo/changePropertySoldOutStatus`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
       'x-api-key': 'Fracspace@2024'
      },
    },
  );
};

export const SearchFSHotelContent = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/travel/getHotelContentHotelId`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
         'x-api-key': 'Fracspace@2024'
      },
    },
  );
};

export const PaymentPayU = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/payments/initiatePayment`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
         'x-api-key': 'Fracspace@2024'
      },
    },
  );
};


export const PayUPaymentVerify = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/payments/verifyPayment`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
         'x-api-key': 'Fracspace@2024'
      },
    },
  );
};


export const HotelBookingFSStore  = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/travel/storeViaHotelBookingData`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
         'x-api-key': 'Fracspace@2024'
      },
    },
  );
};

export const HotelCancleBooking  = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/travel/cancleBooking`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
         'x-api-key': 'Fracspace@2024'
      },
    },
  );
};


export const GetAllCancellationsByEmail = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/travel/getAllCancellationsByEmail`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
         'x-api-key': 'Fracspace@2024'
      },
    },
  );
};

export const GetAllBookingByEmail = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/travel/getViaHotelBookingData`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
         'x-api-key': 'Fracspace@2024'
      },
    },
  );
};

const getBookingFSHotelRequest = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/travel/enquiryForHotelBooking_app`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
         'x-api-key': 'Fracspace@2024'
      },
    },
  );
};
export const GetBookingFSHotel = withLead('stay_enquiry', getBookingFSHotelRequest);
export const CoOwnerBookingverification = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/users/bookFraction`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
         'x-api-key': 'Fracspace@2024'
      },
    },
  );
};
export const GetBookingCancleedCoOwned = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/users/cancelFractionBooking`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
         'x-api-key': 'Fracspace@2024'
      },
    },
  );
};
export const ExpoVisitor = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/expo/postVisitorDetails`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
         'x-api-key': 'Fracspace@2024'
      },
    },
  );
};

export const ExpoExhibitor = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/expo/uploadExhibitorDetails`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
         'x-api-key': 'Fracspace@2024'
      },
    },
  );
};

export const ReviewData = async (payload) => {
  return await axios.post(`${API_ORIGIN}/api/users/videoUploader`,payload,{
    headers: {
      'content-type': 'multipart/form-data',
      'x-api-key': 'Fracspace@2024'
      
    },
  });
};
export const GetReviewData = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/users/getUploadedVideos`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
         'x-api-key': 'Fracspace@2024'
      },
    },
  );
};

export const DreamscapeHotels = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/travel/elasticHotelSearch`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
         'x-api-key': 'Fracspace@2024'
      },
    },
  );
};
export const UserFeedback = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/users/submitFeedbackForm`,
    payload,
    {
      headers: {
       //'content-type': 'multipart/form-data',
       'content-type': 'application/json',
         'x-api-key': 'Fracspace@2024'
      },
    },
  );
};
export const UpComingHotels = async () => {
  return await axios.get (
      `${API_ORIGIN}/api/v1/interiorConstruction/getUpcomingProjects`,
      {
          headers:{
              'Content-Type' : 'application/json',
              'x-api-key' : 'Fracspace@2024',
          },
      },
  );
};

export const GetAllNotification = async payload => {
  return await axios.post(
      `${API_ORIGIN}/api/v1/notifications/showAllNotificationsEnhanced`,
      payload,
      {
          headers: {
              'Content-Type' : 'application/json',
              'x-api-key' : 'Fracspace@2024'
          },
      },
  );
};

export const MonitorNotification = async payload => {
    return await axios.post(
        `${API_ORIGIN}/api/v1/notifications/monitorNotifications`,
        payload,
        {
            headers:{
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};

export const DeleteNotification = async payload => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/notifications/deleteNotification`,
    payload,
    {
      headers: {
        'Content-Type' : 'application/json',
        'x-api-key' : 'Fracspace@2024'
      },
    },
  );
};

export const TransferProperty = async payload => {
  return await axios.post(
      `${API_ORIGIN}/api/users/transferPropertyInvestment`,
      payload,
      {
          headers:{
              'Content-Type' : 'application/json',
              'x-api-key' : 'Fracspace@2024'
          },
      },
  );
};

export const TransferPropertyOTP = async payload => {
  return await axios.post(
      `${API_ORIGIN}/api/users/sendOtpForTransferProcessVerification`,
      payload,
      {
          headers:{
              'Content-Type' : 'application/json',
              'x-api-key' : 'Fracspace@2024'
          },
      },
  );
};
export const TransferPropertyOTPVerify = async payload => {
  return await axios.post(
      `${API_ORIGIN}/api/users/verifyConfirmationOTPForTransferProcess`,
      payload,
      {
          headers:{
              'Content-Type' : 'application/json',
              'x-api-key' : 'Fracspace@2024'
          },
      },
  );
};

export const GetWalletInfo = async payload => {
    return await axios.post (
        `${API_ORIGIN}/api/users/getWalletInfoByEmail`,
        payload,
        {
            headers: {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};
 

export const UploadBankData = async payload => {
    return await axios.post (
        `${API_ORIGIN}/api/users/uploadBankDeatailsToWallet`,
        payload,
        {
            headers: {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};


export const SendOtpForVerification = async payload => {
    return await axios.post (
        `${API_ORIGIN}/api/users/sendOtpForTransferProcessVerification`,
        payload,
        {
            headers: {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};


export const VerifyOtp = async payload => {
    return await axios.post(
        `${API_ORIGIN}/api/users/verifyConfirmationOTPForTransferProcess`,
        payload,
        {
            headers: {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};


export const RequestForWithdrawal = async payload => {
    return await axios.post(
        `${API_ORIGIN}/api/users/requestForBalanceWithdrawal`,
        payload,
        {
            headers: {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};


export const GetWalletTransaction = async payload => {
    return await axios.post(
        `${API_ORIGIN}/api/users/getWalletTransactions`,
        payload,
        {
            headers : {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};


///////////new login api

export const GetRegistration = async payload => {
    return await axios.post(
        `${API_ORIGIN}/api/users/userRegisterationWithoutPassword`,
        payload,
        {
            headers: {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};

export const GetLogin = async payload => {
    return await axios.post(
        `${API_ORIGIN}/api/users/loginWithPhoneNumber`,
        payload,
        {
            headers: {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};

export const GetOtpForLoginWithNumber = async payload => {
    return await axios.post(
        `${API_ORIGIN}/api/users/loginOTPverificationWithPhoneNumber`,
        payload,
        {
            headers : {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};

export const OtpLoginWithEmail = async payload => {
    return await axios.post(
        `${API_ORIGIN}/api/users/sendLoginOTPToUserEmail`,
        payload,
        {
            headers: {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};

export const verifyOtpLogin = async payload => {
    return await axios.post(
        `${API_ORIGIN}/api/users/verifyLoginOTPSentToUserEmail`,
        payload,
        {
            headers : {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};
//package
export const HandlePackage = async () => {
  return await axios.get (
      `${API_ORIGIN}/api/users/getAllPackages`,
      {
          headers:{
              'Content-Type' : 'application/json',
              'x-api-key' : 'Fracspace@2024',
          },
      },
  );
};

const handleEnquiryPackageRequest = async (payload,PackagId )=> {
    return await axios.post(
        `${API_ORIGIN}/api/users/packages/${PackagId}/bookingEnquiry`,
        payload,
        {
            headers : {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );

};
export const handleEnquiryPackage = withLead('package_enquiry', handleEnquiryPackageRequest);


export const GetLabelsProp = async () => {
    return await axios.get(
        `${API_ORIGIN}/api/v1/altaira/getAllProperties`,
        {
            headers: {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};

export const AltairaExp = async () => {
    return await axios.get(
        `${API_ORIGIN}/api/altaira/promo`,
        {
            headers: {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};

const uploadEnquiryRequest = async (payload) => {
    return await axios.post(
        //`${API_ORIGIN}/api/users/altaira/enquireform`,
        `${API_ORIGIN}/api/users/altairaEnquiryForm`,
        payload,
        {
            headers: {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};
export const UploadEnquiry = withLead('altaira_property_enquiry', uploadEnquiryRequest);

export const GetCarousel = async () => {
    return await axios.get(
        `${API_ORIGIN}/api/altaira/promo/ui/getCarouselUi`,
        {
            headers: {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};

export const SetPrimaryAccount = async payload => {
    return await axios.post(
        `${API_ORIGIN}/api/users/setPrimaryBankAccount`,
        payload,
        {
            headers: {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            }
        }
    )
}


export const GetBankLogo = async () => {
    return await axios.get(
        `${API_ORIGIN}/api/v1/bankLogos/getBankDetails`,
        {
            headers: {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};

export const SendOtpForVerificationToEmail = async payload => {
    return await axios.post (
        `${API_ORIGIN}/api/users/sendConfirmationOTPToFractionalOwnerEmail`,
        payload,
        {
            headers: {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};


export const VerifyOtpForVerificationToEmail = async payload => {
    return await axios.post (
        `${API_ORIGIN}/api/users/verifyConfirmationOTPSentToFractionalOwnerEmail`,
        payload,
        {
            headers: {
                'Content-Type' : 'application/json',
                'x-api-key' : 'Fracspace@2024'
            },
        },
    );
};


export const GetFeedbackFormForExit = async() => {
  return await axios.get(
    `${API_ORIGIN}/api/users/getFeedbackFormForExitRequest`,
    {
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};


export const SubmitFeedbackForm = async (payload) => {
  return await axios.post(
    `${API_ORIGIN}/api/users/submitFeedbackFormForExitRequest`,
    payload,
    {
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};


export const updateFCMToken = async (payload) => {
  return await axios.post(
    `${API_ORIGIN}/api/users/updateFCMToken`,
    payload,
    {
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      }
    }
  )
}



// ---------------------- Escape Membership APIs ----------------------

export const createAgreement = async(payload) => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/escapeInvestment/createAgreement`,
    payload,
    {
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};


export const initiatePaymentForEscape = async(payload) => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/escapeInvestment/initiatePayment`,
    payload,
    {
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};



export const verifyPaymentForEscape = async(payload) => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/escapeInvestment/verifyPayment`,
    payload,
    {
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};



export const InvestmentDetailsForEscape = async (userId) => {
  return await axios.get(
    `${API_ORIGIN}/api/v1/escapeInvestment/showUserInvestmentDetails?userId=${userId}`,
    {
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};


export const GetInvestmentDetails = async () => {
  return await axios.get(
    `${API_ORIGIN}/api/v1/escapeInvestment/getInvestmentPlan`,
    {
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};


const enquiryForCreditUsageRequest = async(payload) => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/escapeInvestment/enquiryForCreditUsage`,
    payload,
    {
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};
export const EnquiryForCreditUsage = withLead('membership_credit_enquiry', enquiryForCreditUsageRequest);



export const UpdateBankForMembers = async(payload) => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/escapeInvestment/updateInvesterBankDetails`,
    payload,
    {
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};


export const GetInternationalProperties = async(payload) => {
  return await axios.post(
    `${API_ORIGIN}/api/v1/travel/elasticHotelSearchForGlobalHotelData`,
    payload,
    {
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'Fracspace@2024'
      },
    },
  );
};

/* ------------------------------------------------------------------ *
 *  Concert / Live Music  (contract 1.2)                              *
 * ------------------------------------------------------------------ */

const CONCERT_BASE = `${API_ORIGIN}/api/v1/concerts`;

/** Headers the concert endpoints use for visibility rules and rollouts. */
const concertHeaders = async ({ token } = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    'x-api-key': 'Fracspace@2024',
    'x-platform': Platform.OS,
  };
  try {
    headers['x-app-version'] = DeviceInfo.getVersion();
  } catch (e) {}
  try {
    const id = await DeviceInfo.getUniqueId();
    if (id) headers['x-device-id'] = String(id);
  } catch (e) {}
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
};

/**
 * GET /api/v1/concerts/section
 * Auth is optional - with a token the response adds interestRegistered and
 * interestForm.prefill. Never 401s, so a bad token is safe to send.
 */
export const GetConcertSection = async ({ concertId, cityId, token } = {}) => {
  const params = {};
  if (concertId) params.concertId = concertId;
  if (cityId) params.cityId = cityId;
  params.platform = Platform.OS;
  try {
    params.appVersion = DeviceInfo.getVersion();
  } catch (e) {}

  return await axios.get(`${CONCERT_BASE}/section`, {
    params,
    headers: await concertHeaders({ token }),
  });
};

/**
 * POST /api/v1/concerts/:concertId/interest
 *
 * Success is 201 (or 200 when allowReRegister is on), so this resolves for any
 * 2xx AND for 409, because a 409 carrying data.interestRegistered means the
 * user is already on the list - that is a success for the UI, not an error.
 * Everything else rejects and is classified by classifyInterestError below.
 */
const registerConcertInterestRequest = async (concertId, payload, token) => {
  return await axios.post(
    `${CONCERT_BASE}/${encodeURIComponent(concertId)}/interest`,
    payload,
    {
      headers: await concertHeaders({ token }),
      validateStatus: status =>
        (status >= 200 && status < 300) || status === 409,
    },
  );
};
export const RegisterConcertInterest = withLead('concert_interest', registerConcertInterestRequest);

/**
 * Turns an interest response/error into one of:
 *   { kind: 'success',    data, isNew }      -> show the success sheet
 *   { kind: 'duplicate',  matchedOn, data, errors, message }
 *                                            -> these details are already on
 *                                               the list; data.summary is the
 *                                               ORIGINAL registration
 *   { kind: 'fieldErrors', errors }          -> paint the form
 *   { kind: 'closed',     message, errors }  -> concert or city closed
 *   { kind: 'auth' }                         -> requireLogin is on and the
 *                                               token is missing/expired
 *   { kind: 'error',      message }          -> generic toast
 *
 * Two different 409s share the status code, so they are told apart by
 * `matchedOn` (top level, NOT inside data): present on a duplicate, absent on
 * a sold-out city.
 */
const readInterestBody = res => {
  const body = res?.data || {};
  return { body, data: body?.data || {} };
};

const classify409 = (body, data) => {
  if (body?.matchedOn) {
    return {
      kind: 'duplicate',
      matchedOn: body.matchedOn,
      data,
      errors: body.errors || {},
      message: body.message,
    };
  }
  // older builds of the API answered a duplicate without matchedOn
  if (data?.interestRegistered === true || data?.summary) {
    return {
      kind: 'duplicate',
      matchedOn: 'account',
      data,
      errors: body?.errors || {},
      message: body?.message,
    };
  }
  return { kind: 'closed', message: body?.message, errors: body?.errors || {} };
};

export const classifyInterestResponse = res => {
  const status = res?.status;
  const { body, data } = readInterestBody(res);

  if (status >= 200 && status < 300) {
    // 200 + isNew:false means an existing registration was updated
    return { kind: 'success', data, isNew: data?.isNew !== false };
  }
  if (status === 409) return classify409(body, data);
  return { kind: 'error', message: body?.message };
};

export const classifyInterestError = err => {
  const res = err?.response;
  if (!res) return { kind: 'error', message: null }; // network

  const { body, data } = readInterestBody(res);

  switch (res.status) {
    case 400:
      return {
        kind: 'fieldErrors',
        errors: body?.errors || {},
        message: body?.message,
      };
    case 401:
      return { kind: 'auth', message: body?.message };
    case 404:
      return { kind: 'error', message: body?.message };
    case 409:
      return classify409(body, data);
    case 410:
      return {
        kind: 'closed',
        message: body?.message,
        errors: body?.errors || {},
      };
    default:
      return { kind: 'error', message: body?.message };
  }
};


/* ------------------------------------------------------------------ *
 *  Concert ticket booking                                            *
 * ------------------------------------------------------------------ */

/*
 * Auth, which differs per route:
 *   /section                 - neither key nor token (token only enriches)
 *   /booking/options         - x-api-key required, token OPTIONAL (a token
 *                              adds the wallet balance + ticketsAlreadyHeld)
 *   everything else below    - x-api-key AND bearer token required
 * concertHeaders already sends x-api-key, so passing `token` is all that
 * differs between them.
 *
 * All of these reject on 4xx; classifyBookingError below maps the response.
 * Money is never computed here - the server re-prices everything and ignores
 * any unitPrice / amount / totalAmount the client sends.
 */

/**
 * GET /:concertId/booking/options
 * Tiers, per-user caps, wallet availability and the refund policy.
 * Never 401s without a token - it just returns the logged-out view.
 */
export const GetConcertBookingOptions = async ({ concertId, cityId, token } = {}) => {
  const params = {};
  if (cityId) params.cityId = cityId;
  return await axios.get(
    `${CONCERT_BASE}/${encodeURIComponent(concertId)}/booking/options`,
    { params, headers: await concertHeaders({ token }) },
  );
};

/**
 * POST /:concertId/checkout
 * Prices a basket. Creates nothing, reserves nothing, debits nothing, so it
 * is safe to call on every quantity change or wallet toggle.
 * Body: { cityId, items: [{ ticketTypeId, quantity }], useWallet, walletAmount? }
 */
export const GetConcertCheckoutQuote = async (concertId, payload, token) => {
  return await axios.post(
    `${CONCERT_BASE}/${encodeURIComponent(concertId)}/checkout`,
    payload,
    { headers: await concertHeaders({ token }) },
  );
};

/**
 * POST /:concertId/book
 * Creates the booking and returns the PayU form (or confirms outright when
 * the wallet covers the total).
 *
 * NOT idempotent: two calls create two bookings and two PayU transactions.
 * The button must stay disabled for the whole round trip.
 *
 * A NETWORK failure here is ambiguous - the booking may exist even though we
 * never saw the response. Recover with GetMyConcertBookings({ status:
 * 'pending_payment' }) and resume it; do not simply call this again.
 */
export const CreateConcertBooking = async (concertId, payload, token) => {
  return await axios.post(
    `${CONCERT_BASE}/${encodeURIComponent(concertId)}/book`,
    payload,
    { headers: await concertHeaders({ token }) },
  );
};

/**
 * POST /booking/verify-payment
 * Asks PayU directly and settles the booking. Safe to call repeatedly, and
 * the only authority on whether a payment succeeded - the WebView URL is not.
 * Body: one of { txnID } | { bookingId } | { referenceCode }
 */
export const VerifyConcertPayment = async (payload, token) => {
  return await axios.post(`${CONCERT_BASE}/booking/verify-payment`, payload, {
    headers: await concertHeaders({ token }),
  });
};

/**
 * POST /bookings/:bookingId/pay
 * Re-opens payment for a booking stuck at pending_payment.
 *
 * Checks PayU FIRST: a 200 carrying requiresPayU:false means the earlier
 * attempt actually succeeded and the booking is now confirmed, so the app
 * must NOT open PayU again. Same txnid and amount as the original - it is
 * not re-priced.
 */
export const ResumeConcertPayment = async (bookingId, token) => {
  return await axios.post(
    `${CONCERT_BASE}/bookings/${encodeURIComponent(bookingId)}/pay`,
    {},
    { headers: await concertHeaders({ token }) },
  );
};

/**
 * GET /bookings
 * Stale pending_payment rows are re-checked with PayU during this call, so a
 * booking whose callback was lost can come back confirmed here.
 */
export const GetMyConcertBookings = async ({ status, concertId, page, limit, token } = {}) => {
  const params = {};
  if (status) params.status = status;
  if (concertId) params.concertId = concertId;
  if (page) params.page = page;
  if (limit) params.limit = limit;
  return await axios.get(`${CONCERT_BASE}/bookings`, {
    params,
    headers: await concertHeaders({ token }),
  });
};

/** GET /bookings/:bookingIdOrReferenceCode - both forms of id work. */
export const GetConcertBooking = async (bookingIdOrRef, token) => {
  return await axios.get(
    `${CONCERT_BASE}/bookings/${encodeURIComponent(bookingIdOrRef)}`,
    { headers: await concertHeaders({ token }) },
  );
};

/**
 * POST /bookings/:bookingId/cancel
 * Read the booking first and show its `cancellation` block - that is exactly
 * what the refund will be.
 */
export const CancelConcertBooking = async (bookingIdOrRef, reason, token) => {
  return await axios.post(
    `${CONCERT_BASE}/bookings/${encodeURIComponent(bookingIdOrRef)}/cancel`,
    reason ? { reason } : {},
    { headers: await concertHeaders({ token }) },
  );
};

/**
 * Maps any booking-call failure onto one of:
 *   { kind: 'network' }        -> unknown whether the server acted; on /book
 *                                 this means "look for a pending booking"
 *   { kind: 'fieldErrors' }    -> 400, paint `errors` onto the form
 *   { kind: 'auth' }           -> 401, send to login
 *   { kind: 'forbidden' }      -> 403, someone else's booking
 *   { kind: 'notFound' }       -> 404
 *   { kind: 'conflict' }       -> 409, see the flags below
 *   { kind: 'closed' }         -> 410, concert no longer on sale
 *   { kind: 'error' }          -> anything else
 *
 * The API has no stable error code, so the 409s are told apart by which key
 * `errors` carries - which is structured data, unlike the message string:
 *   errors.walletAmount   -> balance changed since the quote  (walletChanged)
 *   errors.tickets        -> per-user ticket cap reached      (capReached)
 *   errors.cityId         -> that city is not on sale
 *   errors.status         -> the previous PayU attempt failed (retryBlocked)
 *   errors.referenceCode  -> amount mismatch, needs a human   (needsSupport)
 * A 409 with no `errors` at all is a state clash (already confirmed, already
 * cancelled, not cancellable) and the server message is the right thing to
 * show.
 */
export const classifyBookingError = err => {
  const res = err && err.response;
  if (!res) return { kind: 'network', message: null, errors: {}, status: 0 };

  const body = res.data || {};
  const errors = (body && body.errors) || {};
  const keys = Object.keys(errors);
  const base = {
    message: body.message || null,
    errors,
    field: keys.length ? keys[0] : null,
    status: res.status,
  };

  switch (res.status) {
    case 400:
      return { kind: 'fieldErrors', ...base };
    case 401:
      return { kind: 'auth', ...base };
    case 403:
      return { kind: 'forbidden', ...base };
    case 404:
      return { kind: 'notFound', ...base };
    case 409:
      return {
        kind: 'conflict',
        ...base,
        walletChanged: keys.indexOf('walletAmount') !== -1,
        capReached: keys.indexOf('tickets') !== -1,
        cityClosed: keys.indexOf('cityId') !== -1,
        retryBlocked: keys.indexOf('status') !== -1,
        needsSupport: keys.indexOf('referenceCode') !== -1,
      };
    case 410:
      return { kind: 'closed', ...base };
    default:
      return { kind: 'error', ...base };
  }
};
