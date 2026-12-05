-- 提示词分类库 · 数据库初始化脚本
-- 用法：Supabase 后台 → 左侧 SQL Editor → New query → 粘贴本文件全部内容 → Run

-- =========================================
-- 1. 分类表（两级：parent_id 为空即顶级）
-- =========================================
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  parent_id uuid references public.categories(id) on delete cascade,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- =========================================
-- 2. 工具表
-- =========================================
create table public.tools (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort int not null default 0
);

-- =========================================
-- 3. 标签表
-- =========================================
create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

-- =========================================
-- 4. 提示词表
-- =========================================
create table public.prompts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  note text not null default '',
  source_url text,
  tool_id uuid references public.tools(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.prompts.source_url is '原帖链接（可选）';

-- =========================================
-- 5. 提示词 ↔ 分类（多选）
-- =========================================
create table public.prompt_categories (
  prompt_id uuid not null references public.prompts(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  primary key (prompt_id, category_id)
);

-- =========================================
-- 6. 提示词 ↔ 标签（多选）
-- =========================================
create table public.prompt_tags (
  prompt_id uuid not null references public.prompts(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (prompt_id, tag_id)
);

-- =========================================
-- 7. 图片视频表（数量不限）
-- =========================================
create table public.media (
  id uuid primary key default gen_random_uuid(),
  prompt_id uuid not null references public.prompts(id) on delete cascade,
  type text not null check (type in ('image', 'video')),
  url text not null,
  thumb_url text,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- =========================================
-- 索引
-- =========================================
create index idx_media_prompt_sort on public.media(prompt_id, sort);
create index idx_prompt_categories_category on public.prompt_categories(category_id);
create index idx_prompt_tags_tag on public.prompt_tags(tag_id);
create index idx_prompts_updated_at on public.prompts(updated_at desc);
create index idx_categories_parent on public.categories(parent_id, sort);

-- =========================================
-- 自动更新修改时间
-- =========================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger prompts_set_updated_at
before update on public.prompts
for each row execute function public.set_updated_at();

-- =========================================
-- 权限：只有登录用户可读写（匿名访客一律拒绝）
-- =========================================
alter table public.categories enable row level security;
alter table public.tools enable row level security;
alter table public.tags enable row level security;
alter table public.prompts enable row level security;
alter table public.prompt_categories enable row level security;
alter table public.prompt_tags enable row level security;
alter table public.media enable row level security;

create policy "auth_all_categories" on public.categories
  for all to authenticated using (true) with check (true);
create policy "auth_all_tools" on public.tools
  for all to authenticated using (true) with check (true);
create policy "auth_all_tags" on public.tags
  for all to authenticated using (true) with check (true);
create policy "auth_all_prompts" on public.prompts
  for all to authenticated using (true) with check (true);
create policy "auth_all_prompt_categories" on public.prompt_categories
  for all to authenticated using (true) with check (true);
create policy "auth_all_prompt_tags" on public.prompt_tags
  for all to authenticated using (true) with check (true);
create policy "auth_all_media" on public.media
  for all to authenticated using (true) with check (true);

-- =========================================
-- 图片视频存储桶（单个文件上限 50MB）
-- =========================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/quicktime', 'video/webm']
)
on conflict (id) do nothing;

create policy "media_public_read" on storage.objects
  for select to public using (bucket_id = 'media');
create policy "media_auth_insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'media');
create policy "media_auth_update" on storage.objects
  for update to authenticated using (bucket_id = 'media') with check (bucket_id = 'media');
create policy "media_auth_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'media');

-- =========================================
-- 初始分类（之后在网页上可随意增删）
-- =========================================
insert into public.categories (name, sort) values
  ('电商', 1),
  ('广告创意', 2),
  ('漫剧短剧', 3),
  ('社媒内容', 4),
  ('人像摄影', 5),
  ('插画设计', 6),
  ('角色设计', 7),
  ('场景建筑', 8),
  ('UI 与样机', 9),
  ('办公文档', 10),
  ('文本写作', 11),
  ('待整理', 99);

insert into public.categories (name, parent_id, sort)
select v.name, c.id, v.sort
from public.categories c
cross join (values
  ('产品主图', 1), ('场景图', 2), ('模特图', 3), ('白底图', 4), ('详情页', 5)
) as v(name, sort)
where c.name = '电商' and c.parent_id is null;

insert into public.categories (name, parent_id, sort)
select v.name, c.id, v.sort
from public.categories c
cross join (values
  ('海报', 1), ('TVC 分镜', 2), ('品牌视觉', 3), ('节日营销', 4)
) as v(name, sort)
where c.name = '广告创意' and c.parent_id is null;

insert into public.categories (name, parent_id, sort)
select v.name, c.id, v.sort
from public.categories c
cross join (values
  ('角色设定', 1), ('分镜镜头', 2), ('场景背景', 3), ('运镜视频', 4), ('剧本台词', 5)
) as v(name, sort)
where c.name = '漫剧短剧' and c.parent_id is null;

insert into public.categories (name, parent_id, sort)
select v.name, c.id, v.sort
from public.categories c
cross join (values
  ('封面', 1), ('配图', 2), ('图文排版', 3)
) as v(name, sort)
where c.name = '社媒内容' and c.parent_id is null;

-- =========================================
-- 初始工具
-- =========================================
insert into public.tools (name, sort) values
  ('Midjourney', 1),
  ('即梦', 2),
  ('可灵', 3),
  ('GPT-Image', 4),
  ('Flux', 5),
  ('Stable Diffusion', 6),
  ('Sora', 7),
  ('GPT', 8),
  ('Claude', 9);

-- =========================================
-- 初始标签
-- =========================================
insert into public.tags (name) values
  ('写实'), ('电影感'), ('赛博朋克'), ('复古'), ('极简'),
  ('国风'), ('二次元'), ('3D 渲染'), ('水彩'), ('胶片感');

-- =========================================
-- 表权限：登录用户可读写（行级权限由上面的 RLS 策略控制）
-- =========================================
grant usage on schema public to authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant usage, select on sequences to authenticated;
