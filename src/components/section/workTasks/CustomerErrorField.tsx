import { useEffect } from 'react'
import { useWatch } from 'react-hook-form'
import AutoCompleteComp from '@components/general/hookFromInputs/AutoComplete'

type ScopedError = { customerIDs?: number[] | null }

export const appliesToCustomer = (error: ScopedError, customerID?: number | null) =>
    !error.customerIDs?.length || (customerID != null && error.customerIDs.includes(customerID))

export default function CustomerErrorField(props: any) {
    const { control, autoCompleteOption, setValue, value } = props
    const [kiosk, customer, selected] = useWatch({ control, name: ['kiosk', 'customerID', value] })
    const customerID = kiosk?.customerID ?? customer?.id
    const eligible = (error: ScopedError) => appliesToCustomer(error, customerID)

    useEffect(() => {
        if (selected?.some((error: ScopedError) => !appliesToCustomer(error, customerID))) {
            setValue(value, selected.filter((error: ScopedError) => appliesToCustomer(error, customerID)), { shouldDirty: true })
        }
    }, [customerID, selected, setValue, value])

    return <AutoCompleteComp {...props} autoCompleteOption={autoCompleteOption?.filter(eligible)} />
}
