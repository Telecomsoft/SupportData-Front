import AccountMenu from './LayoutTopHeader'

import { Dispatch, SetStateAction, useMemo } from 'react';
import Grid from '@mui/material/Grid2';
import { Typography } from '@mui/material';
import Logo from '../general/Logo';
import { sizeConverter } from '@utility/sizeConverter';
import { LAYOUT_SIDEBAR_DATA } from '@src/data/layout-sidebar-data';
import TreeWrapper from '@components/general/tree/TreeWrapper';
import { useAccessCheck } from '@src/utility/accessCheck';
import { filterNavigationByAccess } from '@components/mobile/utils/navigationAccess';

import ViewKanbanIcon from '@mui/icons-material/ViewKanban';

const sections = [
   { title: '', items: ['dashboard', 'reportsList'] },
   { title: 'عملیات پشتیبانی', items: ['workTasksDesk', 'workTasksList', 'errorsList', 'periodicVisits'] },
   { title: 'تجهیزات و قطعات', items: ['kiosksList', 'repairsList', 'partTransfersList'] },
   { title: 'مشتریان و امور مالی', items: ['customers', 'statementsList'] },
   { title: 'مدیریت سامانه', items: ['baseData', 'devicesList', 'systemSettings'] },
]

type SidebarLayoutProp = {
   setIsOpen: Dispatch<SetStateAction<boolean>>;
   isOpen: boolean;
};

const SidebarLayout = ({ setIsOpen, isOpen }: SidebarLayoutProp) => {
   const { accessCheck } = useAccessCheck();


   const tree = useMemo(() => {
      const visible = filterNavigationByAccess(LAYOUT_SIDEBAR_DATA, accessCheck)
      const byId = new Map(visible.map(item => [item.value, item]))
      const grouped = sections.flatMap(({ title, items }) => {
         const rows = items.map(id => byId.get(id)).filter(Boolean)
         return rows.map((row, index) => {
            byId.delete(row.value)
            return {
               ...row,
               ...(row.value === 'workTasksDesk' && { icon: ViewKanbanIcon }),
               ...(row.value === 'workTasksList' && { name: 'فعالیت‌ها' }),
               ...(row.value === 'errorsList' && { name: 'خطاها' }),
               sectionTitle: index === 0 ? title : undefined,
            }
         })
      })
      return [...grouped, ...byId.values()]
   }, [accessCheck])

   return (
      <Grid container size={12} sx={{ background: 'linear-gradient(165deg, #193D51, #142F42 48%, #102839)', height: '100dvh' }}>
         <Grid container size={12} sx={{ height: '100%', flexDirection: 'column', flexWrap: 'nowrap' }} alignContent={'flex-start'} justifyContent={'center'}>
            <Grid container size={12} onClick={() => setIsOpen(p => !p)} justifyContent={'center'} alignItems={'center'} sx={{ flexWrap: 'nowrap', height: 64, mb: 1, borderBottom: '1px solid #ffffff1f', flexShrink: 0, cursor: 'pointer' }}>
               <Typography variant={'header'} sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'white.1', fontFamily: 'yekanBold', fontSize: sizeConverter(16) }}>
                  <Logo size={36} tile />
                  {isOpen ? 'KIOSK SUPPORT ' : ""}
               </Typography>
            </Grid>

            <Grid container sx={{ width: 1, flex: 1, minHeight: 0, justifyContent: 'center', color: 'white', overflowY: 'auto', overflowX: 'hidden' }}>
               <Grid container size={11} alignContent={'flex-start'}>
                  <TreeWrapper treeHeight={'auto'} data={tree} isFullWidth={isOpen} treeStyle={'layout'} childrenSink={true} />
               </Grid>
            </Grid>

            <AccountMenu expanded={isOpen} />
         </Grid>
      </Grid>
   );
};

export default SidebarLayout;