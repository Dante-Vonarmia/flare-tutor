/** @jsx jsx */
import { jsx, Styled, ThemeProvider } from "theme-ui"
import ReactDOM from "react-dom"
import theme from "./theme"
import Layout from "./layout"
import ContentWithAside from "./content-with-aside"
import Body, { post } from "article:body"

import {lessonStyle,boardTexture} from "./lesson-styles.mjs"

const board=lessonStyle(document.documentElement.dataset.tutorStyle) || lessonStyle()
const viewerTheme={...theme,colors:{...theme.colors,darkBackground:board.board,lightText:board.ink}}

ReactDOM.render(
  <ThemeProvider theme={viewerTheme}>
    <Layout responsive surface={boardTexture(board)}>
      <main>
        <ContentWithAside
          main={
            <Styled.h1 sx={{ paddingBottom: "80px" }}>{post.title}</Styled.h1>
          }
          aside={
            <Styled.p sx={{ paddingTop: 1 }}>
              {post.author}
              <br />
              <span sx={{ fontSize: 1 }}>{post.date}</span>
            </Styled.p>
          }
        />
        <Body />
      </main>
    </Layout>
  </ThemeProvider>,
  document.getElementById("root")
)
