-- 서울 전역 테이블 자리 (build_seoul.py). 달빛야장 6곳과 제안 골목
DELETE FROM alleys WHERE role='proposed';  -- 제안 골목 기준을 바꾸면 예전 골목이 남지 않게
INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ('D3110902','3110902','dalbit','사당오락 달빛야장','관악구 남현동',126.977401,37.474209,0.156,0.3922);
INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ('D3120053','3120053','dalbit','건대 맛의거리','광진구 화양동',127.069414,37.540521,0.3413,0.3519);
INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ('D3130274','3130274','dalbit','사당1동 먹자골목','동작구 사당1동',126.980591,37.478276,0.3527,0.4516);
INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ('D3120186','3120186','dalbit','세로수길','강남구 신사동',127.022574,37.520771,0.408,0.3298);
INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ('D3130153','3130153','dalbit','창동역 상점가','도봉구 창4동',127.049298,37.652914,0.3116,0.4206);
INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ('D3120069','3120069','dalbit','상봉 먹자골목','중랑구 상봉2동',127.087754,37.596376,0.211,0.3831);
INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ('P3111032','3111032','proposed','방이역 1번','송파구 오금동',127.130215,37.508791,0.0969,0.4296);
INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ('P3110415','3110415','proposed','수락산역 4번','노원구 상계1동',127.053151,37.675792,0.1536,0.3883);
INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ('P3110187','3110187','proposed','제기동역 6번','동대문구 용신동',127.032559,37.576085,0.1042,0.4108);
INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ('P3110632','3110632','proposed','방화역 3번','강서구 방화1동',126.81023,37.574537,0.1217,0.4498);
INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ('P3110578','3110578','proposed','대흥역 2번','마포구 염리동',126.94507,37.548237,0.1348,0.3807);
INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ('P3110731','3110731','proposed','금천구청역 1번 출입구','금천구 시흥1동',126.896433,37.455088,0.1001,0.377);
INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ('P3110299','3110299','proposed','정릉역 1번','성북구 정릉1동',127.017978,37.601897,0.1065,0.4844);
INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ('P3110489','3110489','proposed','불광역 3번','은평구 녹번동',126.931003,37.607175,0.115,0.5073);
INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ('P3111062','3111062','proposed','둔촌동역 3번(성내3동주민센터)','강동구 성내3동',127.131637,37.524396,0.1388,0.3934);
INSERT OR REPLACE INTO alleys (id, trdar, role, name, dong, lng, lat, night_share, eve_share) VALUES ('P3110520','3110520','proposed','경의중앙 신촌역','서대문구 신촌동',126.940657,37.557784,0.154,0.4685);
