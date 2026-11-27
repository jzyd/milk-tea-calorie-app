import express from "express";
import cors from "cors";
import { getSupabaseCredentials } from "./storage/database/supabase-client";

const app = express();
const port = process.env.PORT || 9091;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

app.get('/api/v1/health', (req, res) => {
  console.log('Health check success');
  res.status(200).json({ status: 'ok' });
});

// 返回项目公开的 Supabase 配置（url + anonKey），供客户端初始化 Supabase SDK
app.get('/api/v1/supabase-config', async (req, res) => {
  try {
    const { url, anonKey } = await getSupabaseCredentials();

    if (!url || !anonKey) {
      return res.status(500).json({ error: 'Supabase configuration is unavailable' });
    }

    res.json({ url, anonKey });
  } catch (error) {
    console.error('Failed to get Supabase config:', error);
    res.status(500).json({ error: 'Failed to get Supabase config' });
  }
});

app.listen(port, () => {
  console.log(`Server listening at http://localhost:${port}/`);
});
