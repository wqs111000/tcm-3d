# 本机局域网使用

运行 `npm ci && npm run build` 后，执行 `./start-lan.command`。手机和电脑连接同一 Wi-Fi，打开脚本打印的地址。终端保持运行；Ctrl-C 停止服务。修改源码后重新执行 `npm run build`。手动启动脚本直接读取仓库内的 `dist`。

本机登录启动项 `io.local.tcm-3d` 使用 `/Users/Shared/tcm-3d-lan` 中的静态副本，通过 Python 提供服务，监听 3016 端口，仅适合可信局域网；没有访问密码。服务在用户登录后启动，Mac 睡眠或关机时不可用。管理命令：

```sh
launchctl print gui/$(id -u)/io.local.tcm-3d
launchctl kickstart -k gui/$(id -u)/io.local.tcm-3d
launchctl bootout gui/$(id -u)/io.local.tcm-3d
```

穴位为未经专业审校的工程坐标，不用于真人精确取穴；部位专题为解剖科普，不是诊断或康复处方。

更新登录启动项使用的版本：

```sh
npm run build
ditto dist /Users/Shared/tcm-3d-lan
```

该共享目录是对局域网提供的内容，不应放入隐私文件。
