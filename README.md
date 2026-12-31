# 跑单 (Rush Order)

像素风外卖骑手网页游戏。纯静态 ES modules，无构建。规则与分工见 [CONTRACT.md](CONTRACT.md)。

## 运行

ES modules 不能用 `file://` 打开，需要本地静态服务器：

```sh
python3 -m http.server 8080 --bind 127.0.0.1
# 打开 http://127.0.0.1:8080/
```

## 开发

```sh
node tools/run-tests.mjs            # 全部测试 + 数据校验
node tools/validate-data.mjs        # 数据校验（--strict: 数量未达标也报错）
node tools/sim.mjs --bot normal --runs 100   # 赛季模拟（骨架）
```

在线：https://flydement.github.io/paodan/
