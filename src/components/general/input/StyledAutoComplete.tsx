import { Autocomplete, styled } from '@mui/material'

import { sizeConverter } from '@src/utility/sizeConverter'

export const StyledAutoComplete = styled(Autocomplete, {
    shouldForwardProp: (prop) => prop !== 'autocompleteType',
})<{ autocompleteType?: string }>(({ theme }) => ({
    width: '100%',
    minWidth: 0,
    '& .MuiOutlinedInput-root.MuiAutocomplete-inputRoot': {
        paddingBlock: sizeConverter(3, 'height'),
        paddingInlineStart: sizeConverter(10, 'width'),
        // حالت عادی: همه‌چیز در یک خط، ارتفاع ثابت می‌ماند
        flexWrap: 'nowrap',
        overflow: 'hidden',
        '& .MuiAutocomplete-input': {
            paddingBlock: sizeConverter(3, 'height'),
            paddingInline: sizeConverter(4, 'width'),
            height: '1.5rem',
            minWidth: sizeConverter(32, 'width'),
            flex: '1 1 0',
            width: 0,
        },
    },
    // فقط وقتی فوکوس است (کاربر دارد انتخاب می‌کند) اجازه‌ی چند خط می‌دهیم
    '&.Mui-focused .MuiOutlinedInput-root.MuiAutocomplete-inputRoot': {
        flexWrap: 'wrap',
        overflow: 'visible',
    },
    '& .MuiAutocomplete-tag': {
        maxWidth: `calc(100% - ${2 * sizeConverter(2)}px)`,
        height: `max(1.625rem, ${sizeConverter(26, 'height')}px)`,
        margin: sizeConverter(2),
        borderRadius: sizeConverter(6),
        backgroundColor: theme.palette.action.selected,
        // متن چیپ در حالت عادی با «...» کوتاه شود
        minWidth: 0,
        flexShrink: 1,
        '& .MuiChip-label': {
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
        },
    },
    // شمارنده‌ی +N همیشه کامل دیده شود
    '& .MuiAutocomplete-inputRoot .MuiAutocomplete-tag + .MuiAutocomplete-input': { flexShrink: 0 },
    '& .MuiAutocomplete-endAdornment': { display: 'flex', alignItems: 'center' },
}))