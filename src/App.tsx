import { Route, Switch } from "wouter"
import Settings from "./pages/settings"
import Dashboard from "./pages/dashboard"
import EmptyPage from "./components/empty-page"

const App = () => (
  <Switch>
    <Route path="/" component={Dashboard} />
    <Route path="settings" component={Settings} />
    <Route>
      <EmptyPage />
    </Route>
  </Switch>
)

export default App
