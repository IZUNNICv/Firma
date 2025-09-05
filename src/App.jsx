import React, { useState } from 'react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { CssBaseline, Box, Tabs, Tab } from '@mui/material';
import PdfEditor from './PdfEditor';
import CameraTest from './CameraTest';

const theme = createTheme({
  palette: {
    mode: 'light',
  },
});

function App() {
  const [currentTab, setCurrentTab] = useState(0);

  const handleTabChange = (event, newValue) => {
    setCurrentTab(newValue);
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ width: '100%' }}>
        <Tabs 
          value={currentTab} 
          onChange={handleTabChange}
          centered
          sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}
        >
          <Tab label="📄 PDF Editor" />
          <Tab label="📷 Camera Test" />
        </Tabs>
        
        {currentTab === 0 && <PdfEditor />}
        {currentTab === 1 && <CameraTest />}
      </Box>
    </ThemeProvider>
  );
}

export default App;
