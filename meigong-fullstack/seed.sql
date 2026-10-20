-- 自动生成，请勿手改
INSERT OR REPLACE INTO users (id,name,role,company,skills,username,password_hash,password_salt,active)
VALUES ('admin1','张经理','admin',NULL,'[]','admin','EXEi7e5t/OgS95Xzdc1CVQFMoVT1Tqk2LW7kbP6TJBg=','vIkJax7gFdmWrKACAyODNg==',1);
INSERT OR REPLACE INTO users (id,name,role,company,skills,username,password_hash,password_salt,active)
VALUES ('artist1','张设计师','artist',NULL,'["Logo","VI"]','artist1','W8dPauS6/yDUDED36iQIwJJ8wrD6zhXj5CaENsgr598=','TCDU4vcP6+Ppm/8vcOvVnw==',1);
INSERT OR REPLACE INTO users (id,name,role,company,skills,username,password_hash,password_salt,active)
VALUES ('artist2','李设计师','artist',NULL,'["海报","Banner"]','artist2','bBbRhCt9BlZ7DNcIB/z3tPyUfvHmzjGIPwmhUhtla6k=','2KwWu64CxmXem8NgsD9YNQ==',1);
INSERT OR REPLACE INTO users (id,name,role,company,skills,username,password_hash,password_salt,active)
VALUES ('artist3','王设计师','artist',NULL,'["包装","画册"]','artist3','u2WqayCaKZqYP6QdJ9tsiPteND71VKDInLSBP99FHDs=','+WsMkg9CCv2Y6rYx5LIuIA==',1);
INSERT OR REPLACE INTO users (id,name,role,company,skills,username,password_hash,password_salt,active)
VALUES ('artist4','赵设计师','artist',NULL,'["名片","宣传单"]','artist4','CWT/RGIpyKMe6U5cVW/DnvXX7yhb7w/Vf8QnHHn6KPo=','wdKkpIEQZR34zR1GmF/D7g==',1);
INSERT OR REPLACE INTO users (id,name,role,company,skills,username,password_hash,password_salt,active)
VALUES ('artist5','刘设计师','artist',NULL,'["UI","网页"]','artist5','RyejlDyPYoizwnnBNgh+n+bMfcz0vTuTeZm4tiWdAOM=','PAKEq95pN+UQ5gTNoHzANg==',1);
INSERT OR REPLACE INTO users (id,name,role,company,skills,username,password_hash,password_salt,active)
VALUES ('biz1','陈经理','business','公司A','[]','biz1','TKlzpiFMfPodJfBfh95vSPkUS6faaW5vIrqIuzf0Tjk=','nqGgW5X/ebOPXk5622BLOw==',1);
INSERT OR REPLACE INTO users (id,name,role,company,skills,username,password_hash,password_salt,active)
VALUES ('biz2','周经理','business','公司B','[]','biz2','zAH2r6LSFFjtl/Rfn3/q69z2O59VXrzN7FO2FYOK0S8=','wuXnXfZ/+KCd71Q0XmUzug==',1);
INSERT OR REPLACE INTO users (id,name,role,company,skills,username,password_hash,password_salt,active)
VALUES ('biz3','吴经理','business','公司C','[]','biz3','k56BaLChAFq7eKw0byAOO+dxlM7l1UzsqU4a+z+DtaE=','UQXyrYuABKl1r2+5tAXqKg==',1);
INSERT OR REPLACE INTO tasks (id,title,description,type,priority,status,artist_id,business_id,created_at,deadline,estimated_hours,actual_hours,paused_at,pause_reason,completed_at,schedule,comments,attachments,version,updated_at)
VALUES ('task001','新品牌Logo设计','为公司A设计全新品牌Logo，简洁现代，体现科技感','Logo','P0','pending',NULL,'biz1','2026-10-09','2026-10-24',16,0,NULL,NULL,NULL,'[]','[]','[]',1,'2026-10-17T07:04:13.434Z');
INSERT OR REPLACE INTO tasks (id,title,description,type,priority,status,artist_id,business_id,created_at,deadline,estimated_hours,actual_hours,paused_at,pause_reason,completed_at,schedule,comments,attachments,version,updated_at)
VALUES ('task002','产品海报设计','为新产品设计宣传海报，用于线上推广','海报','P1','scheduled','artist3','biz1','2026-10-09','2026-10-24',8,0,NULL,NULL,NULL,'[{"date":"2026-10-18","hours":4},{"date":"2026-10-19","hours":4}]','[]','[]',1,'2026-10-17T07:04:13.434Z');
INSERT OR REPLACE INTO tasks (id,title,description,type,priority,status,artist_id,business_id,created_at,deadline,estimated_hours,actual_hours,paused_at,pause_reason,completed_at,schedule,comments,attachments,version,updated_at)
VALUES ('task003','名片设计','为新入职员工设计名片','名片','P2','scheduled','artist3','biz2','2026-10-09','2026-10-24',4,0,NULL,NULL,NULL,'[{"date":"2026-10-20","hours":4}]','[]','[]',1,'2026-10-17T07:04:13.434Z');
INSERT OR REPLACE INTO tasks (id,title,description,type,priority,status,artist_id,business_id,created_at,deadline,estimated_hours,actual_hours,paused_at,pause_reason,completed_at,schedule,comments,attachments,version,updated_at)
VALUES ('task004','产品包装设计','为新品设计外包装，体现产品特点','包装','P1','in_progress','artist3','biz2','2026-10-09','2026-10-24',24,12,NULL,NULL,NULL,'[{"date":"2026-10-18","hours":8},{"date":"2026-10-19","hours":4}]','[]','[]',1,'2026-10-17T07:04:13.434Z');
INSERT OR REPLACE INTO tasks (id,title,description,type,priority,status,artist_id,business_id,created_at,deadline,estimated_hours,actual_hours,paused_at,pause_reason,completed_at,schedule,comments,attachments,version,updated_at)
VALUES ('task007','活动展架设计','为线下活动设计展架，突出活动主题','展架','P2','paused','artist3','biz1','2026-10-09','2026-10-24',8,2,'2026-10-17','等待客户提供活动详细信息',NULL,'[{"date":"2026-10-21","hours":4},{"date":"2026-10-22","hours":4}]','[{"user":"artist3","content":"任务暂停：等待客户提供活动详细信息","time":"2026/10/17 15:04:13"}]','[]',1,'2026-10-17T07:04:13.464Z');
INSERT OR REPLACE INTO tasks (id,title,description,type,priority,status,artist_id,business_id,created_at,deadline,estimated_hours,actual_hours,paused_at,pause_reason,completed_at,schedule,comments,attachments,version,updated_at)
VALUES ('task008','企业文化墙设计','设计公司文化墙，展示企业价值观','文化墙','P1','revision','artist3','biz3','2026-10-09','2026-10-24',16,10,NULL,NULL,NULL,'[{"date":"2026-10-18","hours":4},{"date":"2026-10-19","hours":2}]','[]','[]',1,'2026-10-17T07:04:13.464Z');
INSERT OR REPLACE INTO tasks (id,title,description,type,priority,status,artist_id,business_id,created_at,deadline,estimated_hours,actual_hours,paused_at,pause_reason,completed_at,schedule,comments,attachments,version,updated_at)
VALUES ('task009','产品说明书设计','设计新产品使用说明书','说明书','P2','review','artist3','biz1','2026-10-09','2026-10-24',12,11,NULL,NULL,NULL,'[{"date":"2026-10-18","hours":6}]','[]','[]',1,'2026-10-17T07:04:13.464Z');
INSERT OR REPLACE INTO tasks (id,title,description,type,priority,status,artist_id,business_id,created_at,deadline,estimated_hours,actual_hours,paused_at,pause_reason,completed_at,schedule,comments,attachments,version,updated_at)
VALUES ('task005','宣传单设计','为线下活动设计宣传单页','宣传单','P3','completed','artist3','biz3','2026-10-09','2026-10-24',6,5,NULL,NULL,'2026-10-15','[{"date":"2026-10-12","hours":5}]','[]','[]',1,'2026-10-17T07:04:13.464Z');
INSERT OR REPLACE INTO tasks (id,title,description,type,priority,status,artist_id,business_id,created_at,deadline,estimated_hours,actual_hours,paused_at,pause_reason,completed_at,schedule,comments,attachments,version,updated_at)
VALUES ('task006','APP界面设计','设计新的移动端APP界面','UI设计','P0','in_progress','artist5','biz3','2026-10-09','2026-10-24',32,20,NULL,NULL,NULL,'[{"date":"2026-10-18","hours":8},{"date":"2026-10-19","hours":8}]','[]','[]',1,'2026-10-17T07:04:13.464Z');
