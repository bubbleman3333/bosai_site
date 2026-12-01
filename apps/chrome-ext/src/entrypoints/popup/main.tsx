import { render } from 'preact';
import '../../styles/tokens.css';
import '../../styles/base.css';
import './popup.css';
import { App } from './App';

render(<App />, document.getElementById('app')!);
