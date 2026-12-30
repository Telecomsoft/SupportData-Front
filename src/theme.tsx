import { red } from '@mui/material/colors'
import iranYekanRegular from '/fonts/IRANYekanX-Regular.woff'
import iranYekanBold from '/fonts/IRANYekanX-Bold.woff'
import iranYekanMedium from '/fonts/IRANYekanX-Medium.woff'
import iranYekanLight from '/fonts/IRANYekanX-Light.woff'
import { sizeConverter } from '@utility/sizeConverter.ts'
import { createTheme } from '@mui/material'


// const theme = createTheme({
//     direction: 'rtl',
//     colorSchemes: {
//         light: {
//             palette: {
//                 dataGrid: {
//                     main: '#316f6d',
//                     bgHeaderPinColor: '#1f4d4b',
//                     bgHeaderColor: '#316f6d',
//                     headerTagColor: '#b0b0b0',
//                     textHeaderColor:'#E5EAF2',
//                     hover: 'rgb(225,225,225)',
//                     // bgHeaderColor: '#f5f5f5',
//                     selection: 'rgb(203,203,203)',
//                     resizeArrowColor: '#B0B0B0',
//                     resizeArrowHoverColor: '#fff',
//                     resizeArrowBlack: '#fff',
//                     actionDisable: '#e0e0e0',
//                     bgRowPinColor: '#eeeeee',
//                     borderColor: '#D3D3D3',
//                     white: '#ffffff',
//                     input: '#eeeeee',
//                     inputHover: '#b0b0b0'
//                 },
//                 bgColor: {
//                     0: '#ffffff',
//                     1: '#ececec',
//                     2: '#f9f9f9',
//                     3: '#f5f5f5',
//                     4: '#e0e0e0',
//                     5: '#b0b0b0',
//                     6: '#a09e9e',
//                     hover: '#1f4d4b',
//                 },
//                 black: {
//                     0: '#000000',
//                     1: '#1C2025',
//                     2: '#333333',
//                     3: '#666666',
//                     4: '#999999',
//                     5: '#B0B0B0',
//                     6: '#CCCCCC',
//                     7: '#D3D3D3',
//                 },
//                 white: {
//                     0: '#ffffff',
//                     1: '#E5EAF2',
//                 },
//                 yellow: {
//                     0: '#f49e14',
//                 },
//                 green: {
//                     0: '#0BD862',
//                     1: '#0BA362',
//                 },
//                 primary: {
//                     main: '#316f6d',
//                 },
//                 secondary: {
//                     main: '#c3c3c3',
//                 },
//                 error: {
//                     main: red.A400,
//                 },
//             },
//         },
//     },
//     typography: {
//         fontFamily: ['yekanNormal', 'yekanBold', 'yekanMedium', 'yekanLight'].join(','),
//         bigHeader: {
//             color: '#1C2025',
//             fontSize: sizeConverter(28),
//             fontFamily: 'yekanBold',
//             letterSpacing: 'normal',
//             lineHeight: 1.2,
//             textAlign: 'center',
//         },
//         header: {
//             color: '#1C2025',
//             fontSize: sizeConverter(20),
//             fontFamily: 'yekanBold',
//             letterSpacing: 'normal',
//             lineHeight: 1.2,
//             textAlign: 'center',
//         },
//         subHeader: {
//             color: '#1C2025',
//             fontSize: sizeConverter(14),
//             fontFamily: 'yekanMedium',
//             letterSpacing: 'normal',
//             lineHeight: 1.2,
//         },
//         subItem: {
//             color: '#1C2025',
//             fontSize: sizeConverter(12),
//             fontFamily: 'yekanMedium',
//             letterSpacing: 'normal',
//             lineHeight: 1.2,
//         },
//         boxTitle: {
//             color: '#1C2025',
//             fontSize: sizeConverter(14),
//             fontFamily: 'yekanBold',
//             letterSpacing: 'normal',
//             lineHeight: 1.2,
//             textAlign: 'center',
//         },
//         dialogTitle: {
//             color: '#1C2025',
//             fontSize: sizeConverter(13),
//             fontFamily: 'yekanNormal',
//             letterSpacing: 'normal',
//             lineHeight: 1.2,
//             textAlign: 'center',
//         },
//         dialogSubTitle: {
//             color: '#1C2025',
//             fontSize: sizeConverter(12),
//             fontFamily: 'yekanBold',
//             letterSpacing: 'normal',
//             lineHeight: 1.2,
//             textAlign: 'center',
//         },
//         normalHeader: {
//             color: '#1C2025',
//             fontSize: sizeConverter(14),
//             fontFamily: 'yekanMedium',
//             letterSpacing: 'normal',
//             lineHeight: 1.8,
//         },
//         normal: {
//             color: '#1C2025',
//             fontSize: sizeConverter(12),
//             fontFamily: 'yekanNormal',
//             letterSpacing: 'normal',
//             lineHeight: 1.8,
//         },
//         normalBold: {
//             color: '#1C2025',
//             fontSize: sizeConverter(12),
//             fontFamily: 'yekanBold',
//             letterSpacing: 'normal',
//             lineHeight: 1.8,
//         },
//         alertHeader: {
//             color: '#1C2025',
//             fontSize: sizeConverter(13),
//             fontFamily: 'yekanBold',
//             letterSpacing: 'normal',
//             lineHeight: 1.2,
//             textAlign: 'center',
//         },
//         alertText: {
//             color: '#1C2025',
//             fontSize: sizeConverter(12),
//             fontFamily: 'yekanMedium',
//             letterSpacing: 'normal',
//             lineHeight: 1.2,
//             textAlign: 'center',
//         },
//         caption: {
//             fontSize: sizeConverter(10),
//             fontFamily: 'yekanNormal',
//             fontWeight: 'normal',
//             letterSpacing: 'normal',
//             lineHeight: 1.2,
//             textAlign: 'center',
//         },
//     },
//     components: {
//         MuiButton: {
//             styleOverrides: {
//                 root: {
//                     variants: [
//                         {
//                             props: { variant: 'main' },
//                             style: ({ theme }: { theme: Theme }) => ({
//                                 backgroundColor: theme.palette.primary['main'],
//                                 borderRadius: sizeConverter(50, 'radius'),
//                                 height: sizeConverter(22, 'height'),
//                                 minWidth: sizeConverter(100, 'width'),
//                                 overflow: 'hidden',
//                                 boxShadow:
//                                     '0 0 1px 0 rgba(0, 0, 0, 0.04), 0 2px 6px 0 rgba(0, 0, 0, 0.04), 0 16px 24px 0 rgba(0, 0, 0, 0.06)',
//                                 padding: `${sizeConverter(50, 'space')}px`,
//                                 fontSize: sizeConverter(11),
//                                 fontWeight: 500,
//                                 fontFamily: 'yekanNormal',
//                                 lineHeight: 1,
//                                 letterSpacing: 'normal',
//                                 textTransform: 'capitalize',
//                                 color: theme.palette.white[0],
//                                 '&:hover': {
//                                     backgroundColor: theme.palette.bgColor['hover'],
//                                 },
//                                 '&:active': {
//                                     backgroundColor: '#131313',
//                                 },
//                                 '&:disabled': {
//                                     opacity: 0.5,
//                                     color: theme.palette.white[0],
//                                 },

//                                 '@media (max-width:900px)': {
//                                     padding: sizeConverter(14, 'space'),
//                                 },
//                             }),
//                         },
//                         {
//                             props: { variant: 'confirm' },
//                             style: ({ theme }: { theme: Theme }) => ({
//                                 backgroundColor: theme.palette.green['0'],
//                                 borderRadius: sizeConverter(50, 'radius'),
//                                 height: sizeConverter(22, 'height'),
//                                 minWidth: sizeConverter(100, 'width'),
//                                 overflow: 'hidden',
//                                 boxShadow:
//                                     '0 0 1px 0 rgba(0, 0, 0, 0.04), 0 2px 6px 0 rgba(0, 0, 0, 0.04), 0 16px 24px 0 rgba(0, 0, 0, 0.06)',
//                                 padding: `${sizeConverter(50, 'space')}px`,
//                                 fontSize: sizeConverter(11),
//                                 fontWeight: 500,
//                                 fontFamily: 'yekanNormal',
//                                 lineHeight: 1,
//                                 letterSpacing: 'normal',
//                                 textTransform: 'capitalize',
//                                 color: theme.palette.white[0],
//                                 '&:hover': {
//                                     backgroundColor: theme.palette.green['1'],
//                                 },
//                                 '&:active': {
//                                     backgroundColor: '#131313',
//                                 },
//                                 '&:disabled': {
//                                     opacity: 0.5,
//                                     color: theme.palette.white[0],
//                                 },

//                                 '@media (max-width:900px)': {
//                                     padding: sizeConverter(14, 'space'),
//                                 },
//                             }),
//                         },
//                     ],
//                 },
//             },
//         },
//         MuiCssBaseline: {
//             styleOverrides: `
//         @font-face {
//           font-family: 'yekanNormal';
//           font-style: normal;
//           font-display: swap;
//           font-weight: 500;
//           src: url(${iranYekanRegular}) format('woff');
//         }
//         @font-face {
//           font-family: 'yekanBold';
//           font-style: normal;
//           font-display: swap;
//           font-weight: 500;
//           src: url(${iranYekanBold}) format('woff');
//         }
//         @font-face {
//           font-family: 'yekanMedium';
//           font-style: normal;
//           font-display: swap;
//           font-weight: 500;
//           src: url(${iranYekanMedium}) format('woff');
//         }
//         @font-face {
//           font-family: 'yekanLight';
//           font-style: normal;
//           font-display: swap;
//           font-weight: 500;
//           src: url(${iranYekanLight}) format('woff');
//         }
//         html {
//           scroll-behavior: smooth;
//           height:100%;
//         }
//         * {
//           scroll-margin-top: 20px;
//         }
//         body {
//            .MuiDialog-paper {
//               border-radius: ${sizeConverter(20)}px !important;
//            }
//           user-select: none;
//           overflow-x: hidden;
//           min-height: 100vh;
//           min-width: 100wv;
//           height:100%;
//           background-color: #f9f9f9;
//           & a {
//             text-decoration: none;
//             color: inherit;
//           }
//           & .MuiList-root {
//             padding-top: 0px;
//             padding-bottom: 0px;
//           }
//           & .max-width-1136 {
//             max-width: 1136px !important;
//           }
//           & .max-width-1312 {
//             max-width: 1312px !important;
//           }
//           & .section-margin-bottom {
//             margin-bottom: 144px !important;
//             @media (max-width:900px) {
//               margin-bottom: 104px !important;
//             }
//           } 
//           min-height: 100%;
//           margin: 0px;
//           &::-webkit-scrollbar, & *::-webkit-scrollbar {
//             background-color: transparent;
//             width: 6px;
//             height: 6px;
//             border-radius: 2px;
//           }
//           &::-webkit-scrollbar-thumb, & *::-webkit-scrollbar-thumb {
//             border-radius: 20px;
//             background-color: #CCCCCC;
//             padding: 0px 1px;
//             min-height: 110px;
//           }     
//           scrollbar-color: #ccc transparent;
//           scrollbar-width: thin;
//         }
//       `,
//         },
//     },
// })
const theme = createTheme({
    direction: 'rtl',
    colorSchemes: {
        light: {
            palette: {
                dataGrid: {
                    main: '#106C68',
                    bgHeaderPinColor: '#162F42',
                    bgHeaderColor: '#24465B',
                    headerTagColor: '#89AFBA',
                    textHeaderColor: '#FFFFFF',
                    hover: '#F0F7F8',
                    selection: '#D9F0ED',
                    resizeArrowColor: '#7897A6',
                    resizeArrowHoverColor: '#106C68',
                    resizeArrowBlack: '#FFFFFF',
                    actionDisable: '#B2C1CB',
                    bgRowPinColor: '#F7FAFC',
                    borderColor: '#D6E1E8',
                    white: '#FFFFFF',
                    input: '#FFFFFF',
                    inputHover: '#EFF6F8'
                },
                bgColor: {
                    0: '#FFFFFF',
                    1: '#FAFCFD',
                    2: '#F1F5F8',
                    3: '#EAF0F5',
                    4: '#DCE5EC',
                    5: '#C4D1DD',
                    6: '#92A8B9',
                    hover: '#095551'
                },
                black: {
                    0: '#172B3B',
                    1: '#2B2B2B',
                    2: '#404040',
                    3: '#666666',
                    4: '#8C8C8C',
                    5: '#B0B0B0',
                    6: '#CCCCCC',
                    7: '#DCE5EC'
                },
                white: {
                    0: '#FFFFFF',
                    1: '#F3F8FA'
                },
                yellow: {
                    0: '#f49e14'                          // طلایی پررنگ (بدون تغییر)
                },
                green: {
                    0: '#13754E',
                    1: '#0F593D'
                },
                primary: {
                    main: '#106C68'
                },
                secondary: {
                    main: '#365C79'
                },
                error: {
                    main: red.A400                         // قرمز خطا (همانند قبل)
                },
            },
        },
    },
    typography: {   // بدون تغییر باقی می‌ماند
        fontFamily: ['yekanNormal', 'yekanBold', 'yekanMedium', 'yekanLight'].join(','),
        bigHeader: {
            color: '#1C2025',
            fontSize: sizeConverter(28),
            fontFamily: 'yekanBold',
            letterSpacing: 'normal',
            lineHeight: 1.2,
            textAlign: 'center',
        },
        header: {
            color: '#1C2025',
            fontSize: sizeConverter(20),
            fontFamily: 'yekanBold',
            letterSpacing: 'normal',
            lineHeight: 1.2,
            textAlign: 'center',
        },
        subHeader: {
            color: '#1C2025',
            fontSize: sizeConverter(14),
            fontFamily: 'yekanMedium',
            letterSpacing: 'normal',
            lineHeight: 1.2,
        },
        subItem: {
            color: '#1C2025',
            fontSize: sizeConverter(12),
            fontFamily: 'yekanMedium',
            letterSpacing: 'normal',
            lineHeight: 1.2,
        },
        boxTitle: {
            color: '#1C2025',
            fontSize: sizeConverter(14),
            fontFamily: 'yekanBold',
            letterSpacing: 'normal',
            lineHeight: 1.2,
            textAlign: 'center',
        },
        dialogTitle: {
            color: '#1C2025',
            fontSize: sizeConverter(13),
            fontFamily: 'yekanNormal',
            letterSpacing: 'normal',
            lineHeight: 1.2,
            textAlign: 'center',
        },
        dialogSubTitle: {
            color: '#1C2025',
            fontSize: sizeConverter(12),
            fontFamily: 'yekanBold',
            letterSpacing: 'normal',
            lineHeight: 1.2,
            textAlign: 'center',
        },
        normalHeader: {
            color: '#1C2025',
            fontSize: sizeConverter(14),
            fontFamily: 'yekanMedium',
            letterSpacing: 'normal',
            lineHeight: 1.8,
        },
        normal: {
            color: '#1C2025',
            fontSize: sizeConverter(12),
            fontFamily: 'yekanNormal',
            letterSpacing: 'normal',
            lineHeight: 1.8,
        },
        normalBold: {
            color: '#1C2025',
            fontSize: sizeConverter(12),
            fontFamily: 'yekanBold',
            letterSpacing: 'normal',
            lineHeight: 1.8,
        },
        alertHeader: {
            color: '#1C2025',
            fontSize: sizeConverter(13),
            fontFamily: 'yekanBold',
            letterSpacing: 'normal',
            lineHeight: 1.2,
            textAlign: 'center',
        },
        alertText: {
            color: '#1C2025',
            fontSize: sizeConverter(12),
            fontFamily: 'yekanMedium',
            letterSpacing: 'normal',
            lineHeight: 1.2,
            textAlign: 'center',
        },
        caption: {
            fontSize: sizeConverter(10),
            fontFamily: 'yekanNormal',
            fontWeight: 'normal',
            letterSpacing: 'normal',
            lineHeight: 1.2,
            textAlign: 'center',
        },
    },
    components: {
        MuiOutlinedInput: {
            styleOverrides: {
                root: {
                    borderRadius: 9,
                    '&:not(.Mui-disabled, .Mui-error, .Mui-focused) fieldset': { borderColor: '#B9CAD5' },
                    '&:hover:not(.Mui-disabled, .Mui-error, .Mui-focused) fieldset': { borderColor: '#71909F' },
                    '&.Mui-focused:not(.Mui-error)': { boxShadow: '0 0 0 3px rgba(16,108,104,.12)' },
                },
            },
        },
        MuiButton: {
            defaultProps: { disableElevation: true },
            styleOverrides: {
                root: {
                    borderRadius: 9,
                    gap: 6,
                    '&.Mui-focusVisible': { outline: '3px solid #65BDB7', outlineOffset: 2 },
                    variants: [
                        {
                            props: ({ variant }) => ['main', 'confirm', 'cancel', 'confirmMobile', 'cancelMobile'].includes(variant ?? ''),
                            style: {
                                fontFamily: 'yekanNormal', fontSize: sizeConverter(12), lineHeight: 1.4,
                                minWidth: sizeConverter(100, 'width'), height: 'clamp(34px, 4.2vh, 42px)',
                                padding: '0 12px', border: '1px solid transparent', color: '#fff',
                                backgroundColor: '#106C68',
                                '&:hover': { backgroundColor: '#095551' },
                                '&:active': { boxShadow: 'inset 0 2px 4px #0002' },
                                '&.Mui-disabled': { color: '#647785', backgroundColor: '#E4EBF0' },
                            },
                        },
                        {
                            props: { variant: 'confirm' },
                            style: { backgroundColor: '#13754E', '&:hover': { backgroundColor: '#0F593D' } },
                        },
                        {
                            props: ({ variant }) => variant === 'cancel' || variant === 'cancelMobile',
                            style: {
                                backgroundColor: '#F6F9FB', color: '#304C60', borderColor: '#CEDBE4',
                                '&:hover': { backgroundColor: '#E7EFF4', borderColor: '#9DB2C1' },
                            },
                        },
                        {
                            props: ({ variant }) => variant === 'confirmMobile' || variant === 'cancelMobile',
                            style: { height: 44, flex: 1, minWidth: 100, fontSize: 14 },
                        },
                    ],
                },
            },
        },
        MuiCssBaseline: {
            styleOverrides: `
        @font-face {
          font-family: 'yekanNormal';
          font-style: normal;
          font-display: swap;
          font-weight: 500;
          src: url(${iranYekanRegular}) format('woff');
        }
        @font-face {
          font-family: 'yekanBold';
          font-style: normal;
          font-display: swap;
          font-weight: 500;
          src: url(${iranYekanBold}) format('woff');
        }
        @font-face {
          font-family: 'yekanMedium';
          font-style: normal;
          font-display: swap;
          font-weight: 500;
          src: url(${iranYekanMedium}) format('woff');
        }
        @font-face {
          font-family: 'yekanLight';
          font-style: normal;
          font-display: swap;
          font-weight: 500;
          src: url(${iranYekanLight}) format('woff');
        }
        html {
          scroll-behavior: smooth;
          height:100%;
        }
        * {
          scroll-margin-top: 20px;
        }
        body {
           .MuiDialog-paper {
              border-radius: ${sizeConverter(20)}px !important;
           }
          user-select: none;
          overflow-x: hidden;
          min-height: 100vh;
          min-width: 100wv;
          height:100%;
          background-color: #f9f9f9;
          & a {
            text-decoration: none;
            color: inherit;
          }
          & .MuiList-root {
            padding-top: 0px;
            padding-bottom: 0px;
          }
          & .max-width-1136 {
            max-width: 1136px !important;
          }
          & .max-width-1312 {
            max-width: 1312px !important;
          }
          & .section-margin-bottom {
            margin-bottom: 144px !important;
            @media (max-width:900px) {
              margin-bottom: 104px !important;
            }
          } 
          min-height: 100%;
          margin: 0px;
          &::-webkit-scrollbar, & *::-webkit-scrollbar {
            background-color: transparent;
            width: 6px;
            height: 6px;
            border-radius: 2px;
          }
          &::-webkit-scrollbar-thumb, & *::-webkit-scrollbar-thumb {
            border-radius: 20px;
            background-color: #CCCCCC;
            padding: 0px 1px;
            min-height: 110px;
          }     
          scrollbar-color: #ccc transparent;
          scrollbar-width: thin;
        }
      `,
        },
    },
})
export default theme
