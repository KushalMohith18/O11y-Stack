require('elastic-apm-node').start({
  serviceName: 'nodejs-demo',
  serverUrl: 'http://apm-server:8200'
})

const express = require('express')
const app = express()

app.get('/', (req, res) => {
  res.send("Hello from NodeJS with APM!")
})

app.get('/slow', (req,res)=>{
    setTimeout(()=>{
        res.send("Slow request completed")
    },2000)
})
app.get("/error", (req,res)=>{
  throw new Error("Test error");
});

app.listen(3000, () => {
  console.log("Server running on port 3000")
})
