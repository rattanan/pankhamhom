module.exports={apps:[{
  name:"pankhamhom",cwd:"/opt/apps/pankhamhom",script:"node_modules/next/dist/bin/next",
  args:"start --hostname 127.0.0.1 --port 3017",instances:1,exec_mode:"fork",
  env:{NODE_ENV:"production",NEXT_TELEMETRY_DISABLED:"1"},
  max_memory_restart:"700M",time:true,autorestart:true,
}]};
